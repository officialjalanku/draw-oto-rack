import type {
  FlangeParams,
  LBracketParams,
  PalletArrayParams,
  RackingSystemParams,
  SpurGearParams,
  SteppedShaftParams,
} from '../types/cad';
import { computeGearGeometry, computePalletLayout, computeRackLayout } from './cadValidation';

const PYTHON_COM_PREAMBLE = `import math
import time
import win32com.client
import pythoncom


def _vt_point(x: float, y: float, z: float = 0.0):
    """Konversi koordinat ke VARIANT VT_R8 agar kompatibel di semua versi AutoCAD."""
    return win32com.client.VARIANT(
        pythoncom.VT_ARRAY | pythoncom.VT_R8,
        [float(x), float(y), float(z)],
    )


def _retry_com(fn, retries: int = 8, delay: float = 0.15):
    """Mengatasi error RPC_E_CALL_REJECTED saat AutoCAD sedang sibuk."""
    for i in range(retries):
        try:
            return fn()
        except pythoncom.com_error as exc:
            if i == retries - 1:
                raise exc
            time.sleep(delay)


def connect_autocad():
    """Menghubungkan Python ke jendela AutoCAD yang sedang aktif."""
    pythoncom.CoInitialize()
    try:
        acad = win32com.client.GetActiveObject("AutoCAD.Application")
    except Exception:
        acad = win32com.client.Dispatch("AutoCAD.Application")
        acad.Visible = True
    doc = acad.ActiveDocument
    msp = doc.ModelSpace
    return acad, doc, msp


def ensure_layer(doc, name: str, color_index: int = 7, linetype: str = "Continuous"):
    """Membuat atau mengatur layer AutoCAD (3=Hijau, 7=Putih, 4=Cyan, 1=Merah)."""
    try:
        layer = doc.Layers.Item(name)
    except Exception:
        layer = doc.Layers.Add(name)
    layer.color = color_index
    if linetype != "Continuous":
        try:
            doc.Linetypes.Load(linetype, "acadiso.lin")
        except Exception:
            pass
        try:
            layer.Linetype = linetype
        except Exception:
            pass
    return layer


def draw_rect(msp, x: float, y: float, w: float, h: float, layer: str):
    """Menggambar polyline tertutup (persegi panjang) di AutoCAD ModelSpace."""
    pts = win32com.client.VARIANT(
        pythoncom.VT_ARRAY | pythoncom.VT_R8,
        [
            x, y,
            x + w, y,
            x + w, y + h,
            x, y + h,
        ],
    )
    pline = _retry_com(lambda: msp.AddLightWeightPolyline(pts))
    pline.Closed = True
    pline.Layer = layer
    return pline


def add_dim_aligned(msp, x1: float, y1: float, x2: float, y2: float, tx: float, ty: float, layer: str, override_text: str = ""):
    """Menambahkan dimensi linear presisi di AutoCAD."""
    dim = _retry_com(
        lambda: msp.AddDimAligned(_vt_point(x1, y1), _vt_point(x2, y2), _vt_point(tx, ty))
    )
    dim.Layer = layer
    if override_text:
        dim.TextOverride = override_text
    return dim
`;

export function generatePalletArrayScript(p: PalletArrayParams): string {
  const layout = computePalletLayout(p);
  return `"""
AutoCAD Automation Script: Pallet & Rack Array Generator
Dibuat oleh AutoCAD PyStudio
Menggambar tata letak pallet dengan aturan:
- D1 minimal 200 mm (jarak aisle / akses)
- D2 minimal 50 mm (celah back-to-back)
- Depth Pallet & Length Pallet manual
- Array Dimensi menggunakan perintah Array AutoCAD
"""

${PYTHON_COM_PREAMBLE}

def draw_pallet_array(
    origin_x: float = 0.0,
    origin_y: float = 0.0,
    depth_pallet: float = ${p.depthPallet},
    length_pallet: float = ${p.lengthPallet},
    d1: float = ${p.d1},
    d2: float = ${p.d2},
    array_dimensi: float = ${p.arrayDimensi},
    pallet_count_per_row: int = ${p.palletCountPerRow},
    array_rows: int = ${p.arrayRows},
    array_mode: str = "${p.arrayMode}",
    include_dimensions: bool = ${p.includeDimensions ? 'True' : 'False'},
):
    # Validasi aturan engineering sesuai standar sketsa
    if d1 < 200:
        raise ValueError(f"D1 ({d1} mm) melanggar batas minimal 200 mm.")
    if d2 < 50:
        raise ValueError(f"D2 ({d2} mm) melanggar batas minimal 50 mm.")
    if array_dimensi < length_pallet:
        raise ValueError(f"Array Dimensi ({array_dimensi} mm) harus >= Length Pallet ({length_pallet} mm).")

    acad, doc, msp = connect_autocad()
    ensure_layer(doc, "${p.layerObject}", color_index=3)   # Hijau AutoCAD
    ensure_layer(doc, "${p.layerDim}", color_index=7)      # Putih AutoCAD

    # Hitung posisi X setiap pallet pada baris dasar: [P0]-D1-[P1]-D2-[P2]-D1-[P3]
    col_positions = []
    gaps = []
    cursor_x = origin_x
    for idx in range(pallet_count_per_row):
        col_positions.append(cursor_x)
        cursor_x += depth_pallet
        if idx < pallet_count_per_row - 1:
            gap_type = "D1" if idx % 2 == 0 else "D2"
            gap_val = d1 if gap_type == "D1" else d2
            gaps.append((gap_type, cursor_x, cursor_x + gap_val, gap_val))
            cursor_x += gap_val

    total_dimensi = cursor_x - origin_x
    total_dimensi_array = (array_rows - 1) * array_dimensi + length_pallet

    # Gambar baris dasar (Row 0) & jalankan AutoCAD ArrayRectangular ke atas
    base_pallets = []
    for idx, px in enumerate(col_positions):
        rect = draw_rect(msp, px, origin_y, depth_pallet, length_pallet, "${p.layerObject}")
        base_pallets.append(rect)

        # Terapkan fungsi Array AutoCAD (ArrayRectangular) pada objek pallet
        if array_rows > 1 and (array_mode == "full-row" or idx == 0):
            _retry_com(lambda r=rect: r.ArrayRectangular(array_rows, 1, 1, array_dimensi, 0.0, 0.0))

    if include_dimensions:
        # 1. Dimensi Depth Pallet di bawah setiap pallet baris dasar
        for px in col_positions:
            add_dim_aligned(
                msp,
                px, origin_y,
                px + depth_pallet, origin_y,
                px + depth_pallet / 2.0, origin_y - 180.0,
                "${p.layerDim}",
                f"Depth Pallet ({depth_pallet:g})",
            )

        # 2. Dimensi Celah D1 & D2
        for gap_type, gx1, gx2, gval in gaps:
            add_dim_aligned(
                msp,
                gx1, origin_y,
                gx2, origin_y,
                (gx1 + gx2) / 2.0, origin_y - 320.0,
                "${p.layerDim}",
                f"{gap_type} ({gval:g})",
            )

        # 3. Dimensi Length Pallet di sisi kiri dan kanan
        add_dim_aligned(
            msp,
            origin_x, origin_y,
            origin_x, origin_y + length_pallet,
            origin_x - 160.0, origin_y + length_pallet / 2.0,
            "${p.layerDim}",
            f"Length Pallet ({length_pallet:g})",
        )
        add_dim_aligned(
            msp,
            origin_x + total_dimensi, origin_y,
            origin_x + total_dimensi, origin_y + length_pallet,
            origin_x + total_dimensi + 160.0, origin_y + length_pallet / 2.0,
            "${p.layerDim}",
            f"Length Pallet ({length_pallet:g})",
        )

        # 4. Dimensi Array Dimensi & Total Dimensi Array di sisi paling kiri
        if array_rows > 1:
            add_dim_aligned(
                msp,
                origin_x, origin_y,
                origin_x, origin_y + array_dimensi,
                origin_x - 420.0, origin_y + array_dimensi / 2.0,
                "${p.layerDim}",
                f"Array Dimensi ({array_dimensi:g})",
            )
            add_dim_aligned(
                msp,
                origin_x, origin_y,
                origin_x, origin_y + total_dimensi_array,
                origin_x - 660.0, origin_y + total_dimensi_array / 2.0,
                "${p.layerDim}",
                f"Total Dimensi Array = {total_dimensi_array:g} mm",
            )

        # 5. Total Dimensi di bagian paling bawah
        add_dim_aligned(
            msp,
            origin_x, origin_y,
            origin_x + total_dimensi, origin_y,
            origin_x + total_dimensi / 2.0, origin_y - 540.0,
            "${p.layerDim}",
            f"Total Dimensi = {total_dimensi:g} mm",
        )

    acad.ZoomExtents()
    print(f"Selesai! Total Dimensi = {total_dimensi:g} mm | Total Dimensi Array = {total_dimensi_array:g} mm")


if __name__ == "__main__":
    # Total Dimensi: ${layout.totalDimensi} mm | Total Dimensi Array: ${layout.totalDimensiArray} mm
    draw_pallet_array()
`;
}

export function generateFlangeScript(p: FlangeParams): string {
  return `"""
AutoCAD Automation Script: Parametric Slip-On Flange (ANSI / DIN)
Dibuat oleh AutoCAD PyStudio
Menggambar flange berlubang lengkap dengan PCD, pola baut polar, dan dimensi.
"""

${PYTHON_COM_PREAMBLE}

def draw_flange(
    cx: float = 0.0,
    cy: float = 0.0,
    outer_diameter: float = ${p.outerDiameter},
    bore_diameter: float = ${p.boreDiameter},
    pcd: float = ${p.pcd},
    bolt_count: int = ${p.boltCount},
    bolt_hole_diameter: float = ${p.boltHoleDiameter},
    hub_diameter: float = ${p.hubDiameter},
    include_dimensions: bool = ${p.includeDimensions ? 'True' : 'False'},
):
    acad, doc, msp = connect_autocad()
    ensure_layer(doc, "MECH_OBJ", color_index=3)            # Hijau
    ensure_layer(doc, "MECH_CENTER", color_index=4, linetype="CENTER")  # Cyan Centerline
    ensure_layer(doc, "MECH_DIM", color_index=7)            # Putih

    # Lingkaran utama (OD, Hub, Bore)
    c_od = _retry_com(lambda: msp.AddCircle(_vt_point(cx, cy), outer_diameter / 2.0))
    c_od.Layer = "MECH_OBJ"

    c_hub = _retry_com(lambda: msp.AddCircle(_vt_point(cx, cy), hub_diameter / 2.0))
    c_hub.Layer = "MECH_OBJ"

    c_bore = _retry_com(lambda: msp.AddCircle(_vt_point(cx, cy), bore_diameter / 2.0))
    c_bore.Layer = "MECH_OBJ"

    # Garis Pitch Circle Diameter (PCD) & Center Crosshair
    c_pcd = _retry_com(lambda: msp.AddCircle(_vt_point(cx, cy), pcd / 2.0))
    c_pcd.Layer = "MECH_CENTER"

    ext = outer_diameter * 0.58
    lx = _retry_com(lambda: msp.AddLine(_vt_point(cx - ext, cy), _vt_point(cx + ext, cy)))
    lx.Layer = "MECH_CENTER"
    ly = _retry_com(lambda: msp.AddLine(_vt_point(cx, cy - ext), _vt_point(cx, cy + ext)))
    ly.Layer = "MECH_CENTER"

    # Lubang baut pertama lalu di-ArrayPolar di AutoCAD
    r_pcd = pcd / 2.0
    first_hole = _retry_com(
        lambda: msp.AddCircle(_vt_point(cx + r_pcd, cy), bolt_hole_diameter / 2.0)
    )
    first_hole.Layer = "MECH_OBJ"
    if bolt_count > 1:
        _retry_com(
            lambda: first_hole.ArrayPolar(bolt_count, 2.0 * math.pi, _vt_point(cx, cy))
        )

    if include_dimensions:
        add_dim_aligned(
            msp,
            cx - outer_diameter / 2.0, cy,
            cx + outer_diameter / 2.0, cy,
            cx, cy - outer_diameter / 2.0 - 28.0,
            "MECH_DIM",
            f"OD {outer_diameter:g}",
        )
        add_dim_aligned(
            msp,
            cx - pcd / 2.0, cy,
            cx + pcd / 2.0, cy,
            cx, cy + outer_diameter / 2.0 + 24.0,
            "MECH_DIM",
            f"PCD {pcd:g} ({bolt_count}x Ø{bolt_hole_diameter:g})",
        )
        add_dim_aligned(
            msp,
            cx - bore_diameter / 2.0, cy,
            cx + bore_diameter / 2.0, cy,
            cx, cy - outer_diameter / 2.0 - 50.0,
            "MECH_DIM",
            f"BORE Ø{bore_diameter:g}",
        )

    acad.ZoomExtents()
    print(f"Flange OD {outer_diameter} mm dengan {bolt_count} baut berhasil digambar.")


if __name__ == "__main__":
    draw_flange()
`;
}

export function generateSpurGearScript(p: SpurGearParams): string {
  const geo = computeGearGeometry(p);
  return `"""
AutoCAD Automation Script: Parametric Involute Spur Gear
Dibuat oleh AutoCAD PyStudio
Menghasilkan profil gigi presisi menggunakan LightWeightPolyline + alur pasak (keyway).
"""

${PYTHON_COM_PREAMBLE}

def draw_spur_gear(
    cx: float = 0.0,
    cy: float = 0.0,
    module: float = ${p.module},
    teeth: int = ${p.teeth},
    bore_diameter: float = ${p.boreDiameter},
    keyway_width: float = ${p.keywayWidth},
    keyway_depth: float = ${p.keywayDepth},
    include_dimensions: bool = ${p.includeDimensions ? 'True' : 'False'},
):
    acad, doc, msp = connect_autocad()
    ensure_layer(doc, "GEAR_OBJ", color_index=3)
    ensure_layer(doc, "GEAR_CENTER", color_index=4, linetype="CENTER")
    ensure_layer(doc, "GEAR_DIM", color_index=7)

    pitch_d = module * teeth
    outer_r = (pitch_d + 2.0 * module) / 2.0
    root_r = (pitch_d - 2.5 * module) / 2.0
    pitch_r = pitch_d / 2.0

    # Profil gigi trapezoidal-involute presisi
    coords = []
    step_angle = 2.0 * math.pi / teeth
    for i in range(teeth):
        a0 = i * step_angle
        a_root1 = a0 - step_angle * 0.24
        a_pitch1 = a0 - step_angle * 0.17
        a_tip1 = a0 - step_angle * 0.10
        a_tip2 = a0 + step_angle * 0.10
        a_pitch2 = a0 + step_angle * 0.17
        a_root2 = a0 + step_angle * 0.24

        for r, ang in [
            (root_r, a_root1),
            (pitch_r, a_pitch1),
            (outer_r, a_tip1),
            (outer_r, a_tip2),
            (pitch_r, a_pitch2),
            (root_r, a_root2),
        ]:
            coords.extend([cx + r * math.cos(ang), cy + r * math.sin(ang)])

    vt_coords = win32com.client.VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_R8, coords)
    gear_poly = _retry_com(lambda: msp.AddLightWeightPolyline(vt_coords))
    gear_poly.Closed = True
    gear_poly.Layer = "GEAR_OBJ"

    # Pitch circle & bore
    c_pitch = _retry_com(lambda: msp.AddCircle(_vt_point(cx, cy), pitch_r))
    c_pitch.Layer = "GEAR_CENTER"

    bore_r = bore_diameter / 2.0
    c_bore = _retry_com(lambda: msp.AddCircle(_vt_point(cx, cy), bore_r))
    c_bore.Layer = "GEAR_OBJ"

    # Alur pasak (Keyway) di bagian atas lubang poros
    kw_half = keyway_width / 2.0
    draw_rect(msp, cx - kw_half, cy + bore_r - 0.5, keyway_width, keyway_depth + 0.5, "GEAR_OBJ")

    if include_dimensions:
        add_dim_aligned(
            msp,
            cx - outer_r, cy,
            cx + outer_r, cy,
            cx, cy - outer_r - 22.0,
            "GEAR_DIM",
            f"OD {outer_r * 2.0:g} (Z={teeth}, m={module:g})",
        )
        add_dim_aligned(
            msp,
            cx - pitch_r, cy,
            cx + pitch_r, cy,
            cx, cy + outer_r + 18.0,
            "GEAR_DIM",
            f"PCD {pitch_d:g}",
        )

    acad.ZoomExtents()
    print(f"Spur Gear Z={teeth}, m={module} (PCD={pitch_d} mm) selesai digambar.")


if __name__ == "__main__":
    # PCD=${geo.pitchDiameter}mm, OD=${geo.outerDiameter}mm, Root=${geo.rootDiameter}mm
    draw_spur_gear()
`;
}

export function generateSteppedShaftScript(p: SteppedShaftParams): string {
  const l3 = Math.max(15, p.totalLength - p.l1 - p.l2);
  return `"""
AutoCAD Automation Script: Stepped Drive Shaft (Poros Bertingkat)
Dibuat oleh AutoCAD PyStudio
Menggambar proyeksi poros 3 tingkat lengkap dengan chamfer, garis sumbu, alur pasak, dan dimensi.
"""

${PYTHON_COM_PREAMBLE}

def draw_stepped_shaft(
    origin_x: float = 0.0,
    origin_y: float = 0.0,
    total_length: float = ${p.totalLength},
    d1: float = ${p.d1},
    l1: float = ${p.l1},
    d2: float = ${p.d2},
    l2: float = ${p.l2},
    d3: float = ${p.d3},
    chamfer: float = ${p.chamfer},
    keyway_length: float = ${p.keywayLength},
    include_dimensions: bool = ${p.includeDimensions ? 'True' : 'False'},
):
    acad, doc, msp = connect_autocad()
    ensure_layer(doc, "SHAFT_OBJ", color_index=3)
    ensure_layer(doc, "SHAFT_CENTER", color_index=4, linetype="CENTER")
    ensure_layer(doc, "SHAFT_DIM", color_index=7)

    l3 = total_length - l1 - l2
    x0 = origin_x
    x1 = x0 + l1
    x2 = x1 + l2
    x3 = x0 + total_length

    r1, r2, r3 = d1 / 2.0, d2 / 2.0, d3 / 2.0
    c = min(chamfer, r1 * 0.4, r3 * 0.4)

    # Kontur luar poros bertingkat tertutup
    profile = [
        x0 + c, origin_y + r1,
        x1, origin_y + r1,
        x1, origin_y + r2,
        x2, origin_y + r2,
        x2, origin_y + r3,
        x3 - c, origin_y + r3,
        x3, origin_y + r3 - c,
        x3, origin_y - r3 + c,
        x3 - c, origin_y - r3,
        x2, origin_y - r3,
        x2, origin_y - r2,
        x1, origin_y - r2,
        x1, origin_y - r1,
        x0 + c, origin_y - r1,
        x0, origin_y - r1 + c,
        x0, origin_y + r1 - c,
    ]
    vt_prof = win32com.client.VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_R8, profile)
    shaft = _retry_com(lambda: msp.AddLightWeightPolyline(vt_prof))
    shaft.Closed = True
    shaft.Layer = "SHAFT_OBJ"

    # Garis bahu vertikal & garis sumbu tengah
    for sx, sr in [(x1, r1), (x2, r2)]:
        line = _retry_com(lambda x=sx, r=sr: msp.AddLine(_vt_point(x, origin_y - r), _vt_point(x, origin_y + r)))
        line.Layer = "SHAFT_OBJ"

    axis = _retry_com(lambda: msp.AddLine(_vt_point(x0 - 15.0, origin_y), _vt_point(x3 + 15.0, origin_y)))
    axis.Layer = "SHAFT_CENTER"

    # Alur pasak pada segmen kanan (D3)
    kw_x = x3 - keyway_length - 6.0
    draw_rect(msp, kw_x, origin_y - r3 * 0.22, keyway_length, r3 * 0.44, "SHAFT_OBJ")

    if include_dimensions:
        add_dim_aligned(msp, x0, origin_y - r2, x1, origin_y - r2, (x0 + x1) / 2, origin_y - r2 - 20.0, "SHAFT_DIM", f"L1={l1:g}")
        add_dim_aligned(msp, x1, origin_y - r2, x2, origin_y - r2, (x1 + x2) / 2, origin_y - r2 - 20.0, "SHAFT_DIM", f"L2={l2:g}")
        add_dim_aligned(msp, x2, origin_y - r2, x3, origin_y - r2, (x2 + x3) / 2, origin_y - r2 - 20.0, "SHAFT_DIM", f"L3={l3:g}")
        add_dim_aligned(msp, x0, origin_y - r2, x3, origin_y - r2, (x0 + x3) / 2, origin_y - r2 - 42.0, "SHAFT_DIM", f"Total={total_length:g}")
        add_dim_aligned(msp, x0 + l1 * 0.5, origin_y - r1, x0 + l1 * 0.5, origin_y + r1, x0 - 22.0, origin_y, "SHAFT_DIM", f"Ø{d1:g}")
        add_dim_aligned(msp, x1 + l2 * 0.5, origin_y - r2, x1 + l2 * 0.5, origin_y + r2, x1 + l2 * 0.5, origin_y + r2 + 22.0, "SHAFT_DIM", f"Ø{d2:g}")

    acad.ZoomExtents()
    print(f"Stepped Shaft panjang {total_length} mm (L3={l3} mm) selesai digambar.")


if __name__ == "__main__":
    draw_stepped_shaft()
`;
}

export function generateLBracketScript(p: LBracketParams): string {
  return `"""
AutoCAD Automation Script: Structural L-Mounting Bracket
Dibuat oleh AutoCAD PyStudio
Menggambar tampak samping (dengan rusuk gusset) dan tampak atas (lubang baut) otomatis.
"""

${PYTHON_COM_PREAMBLE}

def draw_l_bracket(
    origin_x: float = 0.0,
    origin_y: float = 0.0,
    base_length: float = ${p.baseLength},
    vertical_height: float = ${p.verticalHeight},
    width: float = ${p.width},
    thickness: float = ${p.thickness},
    hole_diameter: float = ${p.holeDiameter},
    hole_count_per_leg: int = ${p.holeCountPerLeg},
    gusset_size: float = ${p.gussetSize},
    include_dimensions: bool = ${p.includeDimensions ? 'True' : 'False'},
):
    acad, doc, msp = connect_autocad()
    ensure_layer(doc, "BRACKET_OBJ", color_index=3)
    ensure_layer(doc, "BRACKET_HIDDEN", color_index=4, linetype="DASHED")
    ensure_layer(doc, "BRACKET_DIM", color_index=7)

    # 1. Tampak Samping (Front Elevation)
    front_pts = [
        origin_x, origin_y,
        origin_x + base_length, origin_y,
        origin_x + base_length, origin_y + thickness,
        origin_x + thickness, origin_y + thickness,
        origin_x + thickness, origin_y + vertical_height,
        origin_x, origin_y + vertical_height,
    ]
    vt_front = win32com.client.VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_R8, front_pts)
    poly_front = _retry_com(lambda: msp.AddLightWeightPolyline(vt_front))
    poly_front.Closed = True
    poly_front.Layer = "BRACKET_OBJ"

    # Rusuk penguat (Gusset triangle)
    if gusset_size > 0:
        gusset_line = _retry_com(
            lambda: msp.AddLine(
                _vt_point(origin_x + thickness, origin_y + thickness + gusset_size),
                _vt_point(origin_x + thickness + gusset_size, origin_y + thickness),
            )
        )
        gusset_line.Layer = "BRACKET_OBJ"

    # 2. Tampak Atas (Plan View di bawah tampak samping)
    plan_y = origin_y - width - 60.0
    draw_rect(msp, origin_x, plan_y, base_length, width, "BRACKET_OBJ")
    draw_rect(msp, origin_x, plan_y, thickness, width, "BRACKET_OBJ")

    # Lubang baut pada kaki horizontal
    if hole_count_per_leg > 0:
        hx = origin_x + thickness + (base_length - thickness) * 0.55
        step_y = width / (hole_count_per_leg + 1)
        for i in range(1, hole_count_per_leg + 1):
            c = _retry_com(lambda y=plan_y + i * step_y: msp.AddCircle(_vt_point(hx, y), hole_diameter / 2.0))
            c.Layer = "BRACKET_OBJ"

    if include_dimensions:
        add_dim_aligned(msp, origin_x, origin_y, origin_x + base_length, origin_y, origin_x + base_length / 2, origin_y - 25.0, "BRACKET_DIM", f"Base={base_length:g}")
        add_dim_aligned(msp, origin_x, origin_y, origin_x, origin_y + vertical_height, origin_x - 28.0, origin_y + vertical_height / 2, "BRACKET_DIM", f"Height={vertical_height:g}")
        add_dim_aligned(msp, origin_x, plan_y, origin_x, plan_y + width, origin_x - 28.0, plan_y + width / 2, "BRACKET_DIM", f"Width={width:g}")

    acad.ZoomExtents()
    print(f"L-Bracket {base_length}x{vertical_height}x{width} mm selesai digambar.")


if __name__ == "__main__":
    draw_l_bracket()
`;
}

export function generateRackingScript(p: RackingSystemParams): string {
  const layout = computeRackLayout(p);
  return `"""
AutoCAD Automation Script: ${p.systemType} Pallet Racking System
Dibuat oleh AutoCAD PyStudio — Ketentuan Pallet & Rack Array aktif penuh:
- D1 >= 200 mm, D2 >= 50 mm, Array Dimensi >= length Pallet (${p.lengthPallet} mm)
- Jarak Upright ke Pallet >= 75 mm per sisi (Span Beam Inner >= length_pallet + 150 mm)
- RACK_FRAME (Cyan / ACI 4)  : Upright Frame + Baseplate + Tiang MPU (${p.mpuSize} mm)
- RACK_ANCHOR (Merah / ACI 1): 3x Baut Angkur Tiap Kaki Upright
- RACK_BEAM (Orange / ACI 30): Beam Racking lebar 50 mm
- PALLET_OBJ (Hijau / ACI 3) : Pallet (${p.depthPallet} x ${p.lengthPallet} mm)
- RACK_CENTER (Putih CENTER) : Garis Sumbu Tengah Bay
- RACK_DIM (Putih / ACI 7)   : Dimensi Otomatis
"""

${PYTHON_COM_PREAMBLE}

def draw_racking_system(
    origin_x: float = 0.0,
    origin_y: float = 0.0,
    system_type: str = "${p.systemType}",
    pallet_deep_count: int = ${p.palletDeepCount},
    depth_pallet: float = ${p.depthPallet},
    length_pallet: float = ${p.lengthPallet},
    d1: float = ${p.d1},
    d2: float = ${p.d2},
    array_dimensi: float = ${p.arrayDimensi},
    mpu_size: float = ${p.mpuSize},
    span_beam: float = ${p.spanBeam},
    first_frame_depth: float = ${p.firstFrameDepth},
    other_frame_depth: float = ${p.otherFrameDepth},
    spacer_dim: float = ${p.spacerDim},
    aisle_rows: int = ${p.aisleRows},
    pallet_height: float = ${p.palletHeight},
    pallet_load_kg: float = ${p.palletLoadKg},
    level_count: int = ${p.levelCount},
    show_beams: bool = ${p.showBeams ? 'True' : 'False'},
    include_dimensions: bool = ${p.includeDimensions ? 'True' : 'False'},
    include_section_details: bool = ${p.includeSectionDetails ? 'True' : 'False'},
):
    min_count = 3 if system_type.upper() == "FIFO" else 2
    if pallet_deep_count < min_count or pallet_deep_count > 60:
        raise ValueError(f"Pallet Deep {system_type.upper()} harus antara {min_count} sampai 60.")
    if aisle_rows < 1 or aisle_rows > 50:
        raise ValueError(f"Baris Rack (Array) harus antara 1 sampai 50.")
    if d1 < 200:
        raise ValueError(f"Ketentuan Pallet Array: D1 ({d1} mm) minimal 200 mm.")
    if d2 < 50:
        raise ValueError(f"Ketentuan Pallet Array: D2 ({d2} mm) minimal 50 mm.")
    if array_dimensi < length_pallet:
        raise ValueError(f"Array Dimensi ({array_dimensi} mm) harus >= length Pallet ({length_pallet} mm).")
    if span_beam < length_pallet + 150.0:
        raise ValueError(f"Jarak upright ke pallet min 75 mm per sisi: Span Beam Inner ({span_beam} mm) harus >= {length_pallet + 150.0:g} mm.")

    acad, doc, msp = connect_autocad()
    ensure_layer(doc, "RACK_FRAME", color_index=4)     # Cyan Upright Frame
    ensure_layer(doc, "RACK_ANCHOR", color_index=1)    # Merah Anchor Bolts
    ensure_layer(doc, "RACK_BEAM", color_index=30)     # Orange Beam Racking (50 mm)
    ensure_layer(doc, "PALLET_OBJ", color_index=3)     # Hijau Pallet
    ensure_layer(doc, "RACK_CENTER", color_index=7, linetype="CENTER")
    ensure_layer(doc, "RACK_DIM", color_index=7)       # Putih Dimensi

    beam_w = 50.0  # Lebar profil BEAM RACK sesuai detail gambar teknik
    is_fifo = system_type.upper() == "FIFO"

    # 1. Susun koordinat X pallet sesuai aturan D1 & D2
    pallet_xs = []
    pallet_gaps = []
    cx = origin_x + beam_w
    for i in range(pallet_deep_count):
        pallet_xs.append(cx)
        cx += depth_pallet
        if i < pallet_deep_count - 1:
            is_d1 = (i == 0) or (is_fifo and i == pallet_deep_count - 2)
            gtype = "D1" if is_d1 else "D2"
            gval = d1 if is_d1 else d2
            pallet_gaps.append((gtype, cx, cx + gval, gval))
            cx += gval
    total_length = (cx + beam_w) - origin_x

    # 2. Distribusi First Frame, Other Frame, Spacer, dan Single Upright Rack
    left_w = min(first_frame_depth, total_length / 2.0)
    right_w = min(first_frame_depth if is_fifo else other_frame_depth, total_length - left_w)
    int_start = origin_x + left_w
    int_end = origin_x + total_length - right_w

    segments = []  # (kind, sx, sw, has_single_after, side)
    segments.append(("first-frame", origin_x, left_w, False, "left-entry"))
    if int_end > int_start:
        cur = int_start
        nom_sp = round(spacer_dim * 0.72)
        min_tail = round(spacer_dim * 0.55)
        while int_end - (cur + nom_sp + other_frame_depth) >= min_tail:
            rem_after = int_end - (cur + nom_sp + other_frame_depth)
            if rem_after <= spacer_dim and int_end - (cur + 2 * (nom_sp + other_frame_depth)) < min_tail:
                sp1 = round((int_end - cur - other_frame_depth) / 2.0)
                sp2 = int_end - (cur + sp1 + other_frame_depth)
                segments.append(("spacer", cur, sp1, False, "interior"))
                cur += sp1
                segments.append(("other-frame", cur, other_frame_depth, False, "interior"))
                cur += other_frame_depth
                if sp2 > 0:
                    segments.append(("spacer", cur, sp2, False, "interior"))
                    cur = int_end
                break
            segments.append(("spacer", cur, nom_sp, False, "interior"))
            cur += nom_sp
            segments.append(("other-frame", cur, other_frame_depth, False, "interior"))
            cur += other_frame_depth

        rem = int_end - cur
        if rem > 0:
            if rem > spacer_dim:
                sub_n = math.ceil(rem / spacer_dim)
                sub_c = cur
                for s in range(sub_n):
                    is_last = s == sub_n - 1
                    sw = (int_end - sub_c) if is_last else round(rem / sub_n)
                    segments.append(("spacer", sub_c, sw, not is_last, "interior"))
                    sub_c += sw
            else:
                segments.append(("spacer", cur, rem, False, "interior"))

    if right_w > 0:
        r_kind = "first-frame" if is_fifo else "other-frame"
        r_side = "right-exit" if is_fifo else "right-end"
        segments.append((r_kind, int_end, right_w, False, r_side))

    def draw_upright_footplate(px: float, py: float):
        # Tiang MPU + Baseplate Cyan + 3 Baut Angkur Merah (dikembalikan untuk ArrayRectangular)
        created = [
            draw_rect(msp, px, py, mpu_size, mpu_size, "RACK_FRAME"),
            draw_rect(msp, px - 22.0, py - 17.5, mpu_size + 44.0, mpu_size + 35.0, "RACK_FRAME"),
        ]
        ax = px + mpu_size + 6.0
        for dy in (-mpu_size * 0.34, 0.0, mpu_size * 0.34):
            dot = _retry_com(lambda bx=ax, by=py + mpu_size / 2.0 + dy: msp.AddCircle(_vt_point(bx, by), 7.5))
            dot.Layer = "RACK_ANCHOR"
            created.append(dot)
        return created

    row_pitch_y = max(span_beam + mpu_size, array_dimensi)
    inner_span = row_pitch_y - mpu_size
    rail_entities = []
    bay_entities = []

    base_y = origin_y
    center_y = base_y + (row_pitch_y + mpu_size) / 2.0
    cl = _retry_com(lambda: msp.AddLine(_vt_point(origin_x - 80.0, center_y), _vt_point(origin_x + total_length + 80.0, center_y)))
    cl.Layer = "RACK_CENTER"
    bay_entities.append(cl)

    # Gambar 1 level dasar rail horizontal (akan di-array aisle_rows + 1 sehingga frame tengah menyatu jadi 1)
    # dan 1 bay beam + pallet dasar (di-array aisle_rows baris)
    beam_inner_h = max(200.0, row_pitch_y - mpu_size)
    stub_h = min(220.0, round(beam_inner_h * 0.17))

    for kind, sx, sw, has_single, side in segments:
        if kind in ("first-frame", "other-frame"):
            rail_entities.append(draw_rect(msp, sx, base_y, sw, mpu_size, "RACK_FRAME"))
            rail_entities.extend(draw_upright_footplate(sx, base_y))
            rail_entities.extend(draw_upright_footplate(sx + sw - mpu_size, base_y))

            if show_beams:
                if side == "left-entry":
                    bay_entities.append(draw_rect(msp, sx, base_y + mpu_size, beam_w, stub_h, "RACK_BEAM"))
                    bay_entities.append(draw_rect(msp, sx, base_y + row_pitch_y - stub_h, beam_w, stub_h, "RACK_BEAM"))
                else:
                    bay_entities.append(draw_rect(msp, sx, base_y + mpu_size, beam_w, beam_inner_h, "RACK_BEAM"))

                rbx = sx + sw - beam_w
                if side == "right-exit":
                    bay_entities.append(draw_rect(msp, rbx, base_y + mpu_size, beam_w, stub_h, "RACK_BEAM"))
                    bay_entities.append(draw_rect(msp, rbx, base_y + row_pitch_y - stub_h, beam_w, stub_h, "RACK_BEAM"))
                else:
                    bay_entities.append(draw_rect(msp, rbx, base_y + mpu_size, beam_w, beam_inner_h, "RACK_BEAM"))

        if has_single:
            ux = sx + sw - mpu_size / 2.0
            rail_entities.extend(draw_upright_footplate(ux, base_y))
            if show_beams:
                bay_entities.append(draw_rect(msp, sx + sw - beam_w / 2.0, base_y + mpu_size, beam_w, beam_inner_h, "RACK_BEAM"))

    # Gambar Pallet Hijau mengikuti D1 & D2 pada bay dasar
    pal_y = base_y + mpu_size + (row_pitch_y - mpu_size - length_pallet) / 2.0
    for px in pallet_xs:
        bay_entities.append(draw_rect(msp, px, pal_y, depth_pallet, length_pallet, "PALLET_OBJ"))

    # Array rail horizontal sebanyak (aisle_rows + 1) agar frame tengah menyatu jadi 1 rail bersama
    for obj in rail_entities:
        _retry_com(lambda o=obj: o.ArrayRectangular(aisle_rows + 1, 1, 1, row_pitch_y, 0.0, 0.0))

    if aisle_rows > 1:
        for obj in bay_entities:
            _retry_com(lambda o=obj: o.ArrayRectangular(aisle_rows, 1, 1, row_pitch_y, 0.0, 0.0))

    total_array_depth = aisle_rows * row_pitch_y + mpu_size

    if include_dimensions:
        for kind, sx, sw, has_single, _ in segments:
            label = (
                f"Depth Frame-First Frame ({sw:g})"
                if kind == "first-frame"
                else (
                    f"Depth Frame-other frame ({sw:g})"
                    if kind == "other-frame"
                    else (f"Spacer+Single Upright ({sw:g})" if has_single else f"Spacer 1 dim ({sw:g})")
                )
            )
            add_dim_aligned(msp, sx, origin_y, sx + sw, origin_y, sx + sw / 2.0, origin_y - 220.0, "RACK_DIM", label)

        for gtype, gx1, gx2, gval in pallet_gaps:
            add_dim_aligned(msp, gx1, pal_y, gx2, pal_y, (gx1 + gx2) / 2.0, origin_y - 360.0, "RACK_DIM", f"{gtype}: {gval:g}")

        add_dim_aligned(
            msp, origin_x, origin_y, origin_x + total_length, origin_y,
            origin_x + total_length / 2.0, origin_y - 540.0, "RACK_DIM",
            f"Total Dimensi {system_type} = {total_length:g} mm ({pallet_deep_count} Pallet)",
        )
        add_dim_aligned(
            msp, origin_x, origin_y + mpu_size, origin_x, origin_y + row_pitch_y,
            origin_x - 220.0, origin_y + mpu_size + inner_span / 2.0, "RACK_DIM",
            f"span beam INNER ({inner_span:g})",
        )
        add_dim_aligned(
            msp, origin_x, origin_y, origin_x, origin_y + mpu_size,
            origin_x - 220.0, origin_y - 160.0, "RACK_DIM",
            f"MPU {mpu_size:g}mm",
        )
        side_clearance = (inner_span - length_pallet) / 2.0
        clr_x = (pallet_xs[0] if pallet_xs else origin_x + 50.0) + 190.0
        add_dim_aligned(
            msp, clr_x - 80.0, origin_y + mpu_size, clr_x - 80.0, pal_y,
            clr_x, origin_y - 60.0, "RACK_DIM",
            f"{side_clearance:g}",
        )
        add_dim_aligned(
            msp, clr_x - 80.0, pal_y + length_pallet, clr_x - 80.0, origin_y + row_pitch_y,
            clr_x, origin_y + row_pitch_y + mpu_size + 60.0, "RACK_DIM",
            f"{side_clearance:g}",
        )
        if aisle_rows > 1:
            add_dim_aligned(
                msp, origin_x, origin_y, origin_x, origin_y + total_array_depth,
                origin_x - 460.0, origin_y + total_array_depth / 2.0, "RACK_DIM",
                f"Total Array Rack = {total_array_depth:g} mm",
            )

    if include_section_details:
        # 3. Potongan Detail Elevasi (mengikuti Tinggi Pallet + Bracing 115(fix)/L500/L600 Horizontal & Diagonal)
        sec_base_y = origin_y - (level_count * (pallet_height + 350.0) + 3200.0)
        level_pitch_z = pallet_height + 350.0
        top_beam_y = 431.0 + (level_count - 1) * level_pitch_z
        upright_h = top_beam_y + 269.0
        total_sec_h = top_beam_y + pallet_height
        pal_clear_x = (inner_span - length_pallet) / 2.0

        def draw_frame_bracing(x_left: float, x_right: float, y_base: float):
            fix_b = 115.0
            top_b = max(fix_b + 250.0, upright_h - 75.0)
            b_nodes = [fix_b]
            cur_b = fix_b
            diags = []
            if cur_b + 500.0 <= top_b - 250.0:
                diags.append((cur_b, cur_b + 500.0, True))
                cur_b += 500.0
                idx = 1
                while cur_b + 600.0 <= top_b - 250.0:
                    diags.append((cur_b, cur_b + 600.0, idx % 2 == 0))
                    cur_b += 600.0
                    idx += 1
            for hy in (fix_b, cur_b, top_b):
                _retry_com(lambda ay=y_base + hy: msp.AddLine(_vt_point(x_left, ay), _vt_point(x_right, ay))).Layer = "RACK_FRAME"
            for dy1, dy2, l_to_r in diags:
                ax, bx = (x_left, x_right) if l_to_r else (x_right, x_left)
                _retry_com(lambda x1=ax, x2=bx, y1=y_base + dy1, y2=y_base + dy2: msp.AddLine(_vt_point(x1, y1), _vt_point(x2, y2))).Layer = "RACK_FRAME"

        def add_text_acad(tx: float, ty: float, content: str, height: float, layer: str):
            t = _retry_com(lambda: msp.AddText(content, _vt_point(tx, ty), height))
            t.Layer = layer
            return t

        # A. Isometric Pallet Size & Load (1000 x 1200 x pallet_height, Kg)
        iso_x = origin_x + depth_pallet * 0.9
        iso_y = sec_base_y + 400.0
        dx_i, dy_i = depth_pallet * 0.86, depth_pallet * 0.45
        lx_i, ly_i = length_pallet * 0.86, length_pallet * 0.45
        hz_i = pallet_height * 1.15
        p_f = (iso_x, iso_y)
        p_l = (iso_x - dx_i, iso_y + dy_i)
        p_r = (iso_x + lx_i, iso_y + ly_i)
        p_b = (iso_x - dx_i + lx_i, iso_y + dy_i + ly_i)
        for a, b in [(p_f, p_l), (p_f, p_r), (p_l, p_b), (p_r, p_b)]:
            _retry_com(lambda p1=a, p2=b: msp.AddLine(_vt_point(*p1), _vt_point(*p2))).Layer = "PALLET_OBJ"
            _retry_com(lambda p1=a, p2=b: msp.AddLine(_vt_point(p1[0], p1[1] + hz_i), _vt_point(p2[0], p2[1] + hz_i))).Layer = "PALLET_OBJ"
        for a in [p_f, p_l, p_r, p_b]:
            _retry_com(lambda p1=a: msp.AddLine(_vt_point(*p1), _vt_point(p1[0], p1[1] + hz_i))).Layer = "PALLET_OBJ"
        add_text_acad(origin_x, iso_y + hz_i + 450.0, f"Pallet Size & load ({pallet_load_kg:g}Kg)", 140.0, "RACK_DIM")
        add_dim_aligned(msp, p_r[0], p_r[1], p_r[0], p_r[1] + hz_i, p_r[0] + 280.0, p_r[1] + hz_i / 2.0, "RACK_ANCHOR", f"{pallet_height:g}")

        # B. Front View - First Frame & Other Frame (spacing >= 1050mm agar label elevasi tidak menabrak frame)
        front_bays = min(aisle_rows, 4)
        bay_group_w = front_bays * inner_span + (front_bays + 1) * mpu_size
        fv_x = origin_x + 4200.0
        for fv_idx, (title, frame_d) in enumerate([("FRONT VIEW - FIRST FRAME", first_frame_depth), ("FRONT VIEW - OTHER FRAME", other_frame_depth)]):
            fx0 = fv_x + fv_idx * (bay_group_w + min(frame_d, 1500.0) + 2400.0)
            for c_idx in range(front_bays + 1):
                draw_rect(msp, fx0 + c_idx * (inner_span + mpu_size), sec_base_y, mpu_size, upright_h, "RACK_FRAME")
            base_front_objs = []
            for b_idx in range(front_bays):
                bx = fx0 + mpu_size + b_idx * (inner_span + mpu_size)
                base_front_objs.append(draw_rect(msp, bx, sec_base_y + 431.0 - 120.0, inner_span, 120.0, "RACK_BEAM"))
                base_front_objs.append(draw_rect(msp, bx + pal_clear_x, sec_base_y + 431.0, length_pallet, pallet_height, "PALLET_OBJ"))
                add_dim_aligned(msp, bx, sec_base_y, bx + inner_span, sec_base_y, bx + inner_span / 2.0, sec_base_y - 260.0, "RACK_DIM", f"{inner_span:g}")
            for obj in base_front_objs:
                _retry_com(lambda o=obj: o.ArrayRectangular(level_count, 1, 1, level_pitch_z, 0.0, 0.0))
            side_truss_x = fx0 + bay_group_w + 1080.0
            side_truss_w = min(frame_d, 1500.0)
            draw_rect(msp, side_truss_x, sec_base_y, mpu_size, upright_h, "RACK_FRAME")
            draw_rect(msp, side_truss_x + side_truss_w - mpu_size, sec_base_y, mpu_size, upright_h, "RACK_FRAME")
            draw_frame_bracing(side_truss_x + mpu_size, side_truss_x + side_truss_w - mpu_size, sec_base_y)
            add_text_acad(fx0, sec_base_y - 680.0, f"{title} ({level_count} HPL)", 150.0, "RACK_DIM")
            add_dim_aligned(msp, fx0, sec_base_y, fx0, sec_base_y + upright_h, fx0 - 480.0, sec_base_y + upright_h / 2.0, "RACK_DIM", f"{upright_h:g}")
            add_dim_aligned(msp, fx0, sec_base_y, fx0, sec_base_y + total_sec_h, fx0 - 860.0, sec_base_y + total_sec_h / 2.0, "RACK_DIM", f"{total_sec_h:g}")

        # C. Side View ({level_count} HPL x {pallet_deep_count} Deep + Bracing Horizontal/Diagonal L500/L600)
        sv_x = fv_x + 2 * (bay_group_w + 3400.0)
        for kind, sx, sw, has_single, _ in segments:
            rsx = sv_x + (sx - origin_x)
            if kind in ("first-frame", "other-frame"):
                draw_rect(msp, rsx, sec_base_y, mpu_size, upright_h, "RACK_FRAME")
                draw_rect(msp, rsx + sw - mpu_size, sec_base_y, mpu_size, upright_h, "RACK_FRAME")
                draw_frame_bracing(rsx + mpu_size, rsx + sw - mpu_size, sec_base_y)
            elif has_single:
                draw_rect(msp, rsx + sw - mpu_size / 2.0, sec_base_y, mpu_size, upright_h, "RACK_FRAME")
        sv_lvl_objs = [draw_rect(msp, sv_x, sec_base_y + 431.0 - 120.0, total_length, 120.0, "RACK_BEAM")]
        for px in pallet_xs:
            sv_lvl_objs.append(draw_rect(msp, sv_x + (px - origin_x), sec_base_y + 431.0, depth_pallet, pallet_height, "PALLET_OBJ"))
        for obj in sv_lvl_objs:
            _retry_com(lambda o=obj: o.ArrayRectangular(level_count, 1, 1, level_pitch_z, 0.0, 0.0))
        add_text_acad(sv_x, sec_base_y - 680.0, f"SIDE VIEW - {system_type} ({level_count} HPL, {pallet_deep_count} Deep, Pitch={level_pitch_z:g})", 150.0, "RACK_DIM")
        add_dim_aligned(msp, sv_x, sec_base_y, sv_x + total_length, sec_base_y, sv_x + total_length / 2.0, sec_base_y - 360.0, "RACK_DIM", f"Total = {total_length:g} mm ({pallet_deep_count} Deep)")
        add_dim_aligned(msp, sv_x, sec_base_y, sv_x, sec_base_y + total_sec_h, sv_x - 420.0, sec_base_y + total_sec_h / 2.0, "RACK_DIM", f"{total_sec_h:g} (Upright {upright_h:g})")

    acad.ZoomExtents()
    print(f"{system_type} Racking ({pallet_deep_count} pallet x {aisle_rows} baris x {level_count} HPL, Panjang={total_length:g} mm, Tinggi={total_sec_h if include_section_details else 0:g} mm) selesai digambar.")


if __name__ == "__main__":
    # Estimasi Total Panjang ${p.systemType}: ${layout.totalLength} mm · Total Array: ${layout.totalDepthY} mm · Tinggi ${layout.section.levelCount} HPL: ${layout.section.totalHeight} mm (${layout.pallets.length} pallet)
    draw_racking_system()
`;
}

export function generatePythonScriptByComponent(
  component: string,
  params: unknown
): string {
  switch (component) {
    case 'lifo-rack':
    case 'fifo-rack':
      return generateRackingScript(params as RackingSystemParams);
    case 'flange':
      return generateFlangeScript(params as FlangeParams);
    case 'spur-gear':
      return generateSpurGearScript(params as SpurGearParams);
    case 'stepped-shaft':
      return generateSteppedShaftScript(params as SteppedShaftParams);
    case 'l-bracket':
      return generateLBracketScript(params as LBracketParams);
    default:
      return generateRackingScript(params as RackingSystemParams);
  }
}
