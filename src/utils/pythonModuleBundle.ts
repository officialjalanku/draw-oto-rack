export interface ModuleBundleFile {
  id: string;
  filename: string;
  language: 'python' | 'lisp' | 'text' | 'markdown';
  title: string;
  description: string;
  content: string;
}

export const MODULE_BUNDLE_FILES: ModuleBundleFile[] = [
  {
    id: 'acad_connector',
    filename: 'acad_connector.py',
    language: 'python',
    title: 'Core AutoCAD COM Engine',
    description:
      'Konektor COM berkecepatan tinggi dengan auto-retry RPC, helper koordinat VARIANT, manajemen Layer, DimStyle, dan pemilihan titik interaktif langsung dari layar AutoCAD.',
    content: `"""
acad_connector.py
Modul inti penghubung Python <-> AutoCAD (ActiveX / COM Automation).
Kompatibel dengan AutoCAD 2018 - 2026 & Python 3.9 - 3.13.
"""

import time
from typing import Optional, Tuple
import pythoncom
import win32com.client


class AcadConnectionError(RuntimeError):
    """Error saat AutoCAD belum terbuka atau COM belum siap."""


class AcadEngine:
    def __init__(self, auto_launch: bool = False):
        pythoncom.CoInitialize()
        try:
            self.acad = win32com.client.GetActiveObject("AutoCAD.Application")
        except Exception as exc:
            if not auto_launch:
                raise AcadConnectionError(
                    "AutoCAD aktif tidak ditemukan. Buka aplikasi AutoCAD dan sebuah file .dwg terlebih dahulu."
                ) from exc
            self.acad = win32com.client.Dispatch("AutoCAD.Application")
            self.acad.Visible = True

        self.doc = self.acad.ActiveDocument
        self.msp = self.doc.ModelSpace

    @staticmethod
    def vt_point(x: float, y: float, z: float = 0.0):
        return win32com.client.VARIANT(
            pythoncom.VT_ARRAY | pythoncom.VT_R8,
            [float(x), float(y), float(z)],
        )

    @staticmethod
    def vt_points_2d(flat_xy: list[float]):
        return win32com.client.VARIANT(
            pythoncom.VT_ARRAY | pythoncom.VT_R8,
            [float(v) for v in flat_xy],
        )

    @staticmethod
    def retry(fn, attempts: int = 10, delay: float = 0.12):
        for idx in range(attempts):
            try:
                return fn()
            except pythoncom.com_error as exc:
                if idx == attempts - 1:
                    raise exc
                time.sleep(delay)

    def ensure_layer(self, name: str, color_index: int = 7, linetype: str = "Continuous"):
        try:
            layer = self.doc.Layers.Item(name)
        except Exception:
            layer = self.doc.Layers.Add(name)
        layer.color = color_index
        if linetype != "Continuous":
            try:
                self.doc.Linetypes.Load(linetype, "acadiso.lin")
            except Exception:
                pass
            try:
                layer.Linetype = linetype
            except Exception:
                pass
        return layer

    def pick_point_in_autocad(self, prompt: str = "\\nPilih titik dasar di AutoCAD: ") -> Tuple[float, float]:
        """Meminta user mengklik titik koordinat langsung pada viewport AutoCAD."""
        self.acad.Visible = True
        pt = self.doc.Utility.GetPoint(self.vt_point(0, 0, 0), prompt)
        return float(pt[0]), float(pt[1])

    def draw_rect(self, x: float, y: float, width: float, height: float, layer: str):
        pts = self.vt_points_2d([
            x, y,
            x + width, y,
            x + width, y + height,
            x, y + height,
        ])
        poly = self.retry(lambda: self.msp.AddLightWeightPolyline(pts))
        poly.Closed = True
        poly.Layer = layer
        return poly

    def draw_polyline(self, flat_xy: list[float], layer: str, closed: bool = True):
        pts = self.vt_points_2d(flat_xy)
        poly = self.retry(lambda: self.msp.AddLightWeightPolyline(pts))
        poly.Closed = closed
        poly.Layer = layer
        return poly

    def draw_circle(self, cx: float, cy: float, radius: float, layer: str):
        circle = self.retry(lambda: self.msp.AddCircle(self.vt_point(cx, cy), float(radius)))
        circle.Layer = layer
        return circle

    def draw_line(self, x1: float, y1: float, x2: float, y2: float, layer: str):
        line = self.retry(lambda: self.msp.AddLine(self.vt_point(x1, y1), self.vt_point(x2, y2)))
        line.Layer = layer
        return line

    def add_dim_aligned(
        self,
        x1: float,
        y1: float,
        x2: float,
        y2: float,
        tx: float,
        ty: float,
        layer: str,
        override_text: Optional[str] = None,
    ):
        dim = self.retry(
            lambda: self.msp.AddDimAligned(
                self.vt_point(x1, y1),
                self.vt_point(x2, y2),
                self.vt_point(tx, ty),
            )
        )
        dim.Layer = layer
        if override_text:
            dim.TextOverride = override_text
        return dim

    def zoom_extents(self):
        self.retry(lambda: self.acad.ZoomExtents())
`,
  },
  {
    id: 'mechanical_components',
    filename: 'mechanical_components.py',
    language: 'python',
    title: 'Library Komponen Mekanikal & Pallet Array',
    description:
      'Kumpulan fungsi builder parametrik untuk Pallet & Rack Array (sesuai aturan D1>=200mm, D2>=50mm), Flange Berlubang, Spur Gear, Stepped Shaft, dan L-Bracket.',
    content: `"""
mechanical_components.py
Library fungsi gambar teknik parametrik otomatis untuk AutoCAD.
"""

import math
from acad_connector import AcadEngine


def build_pallet_rack_array(
    engine: AcadEngine,
    origin_x: float = 0.0,
    origin_y: float = 0.0,
    depth_pallet: float = 1000.0,
    length_pallet: float = 1200.0,
    d1: float = 200.0,
    d2: float = 50.0,
    array_dimensi: float = 1450.0,
    pallet_count_per_row: int = 4,
    array_rows: int = 2,
    array_mode: str = "leader",
    include_dimensions: bool = True,
) -> dict:
    if d1 < 200:
        raise ValueError(f"Jarak D1 minimal 200 mm (input: {d1} mm).")
    if d2 < 50:
        raise ValueError(f"Jarak D2 minimal 50 mm (input: {d2} mm).")
    if array_dimensi < length_pallet:
        raise ValueError(
            f"Array Dimensi ({array_dimensi} mm) harus >= Length Pallet ({length_pallet} mm)."
        )

    engine.ensure_layer("PALLET_OBJ", color_index=3)  # Hijau
    engine.ensure_layer("PALLET_DIM", color_index=7)  # Putih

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

    for idx, px in enumerate(col_positions):
        rect = engine.draw_rect(px, origin_y, depth_pallet, length_pallet, "PALLET_OBJ")
        if array_rows > 1 and (array_mode == "full-row" or idx == 0):
            engine.retry(
                lambda r=rect: r.ArrayRectangular(array_rows, 1, 1, array_dimensi, 0.0, 0.0)
            )

    if include_dimensions:
        for px in col_positions:
            engine.add_dim_aligned(
                px, origin_y, px + depth_pallet, origin_y,
                px + depth_pallet / 2.0, origin_y - 180.0,
                "PALLET_DIM", f"Depth Pallet ({depth_pallet:g})"
            )
        for gap_type, gx1, gx2, gval in gaps:
            engine.add_dim_aligned(
                gx1, origin_y, gx2, origin_y,
                (gx1 + gx2) / 2.0, origin_y - 320.0,
                "PALLET_DIM", f"{gap_type} ({gval:g})"
            )
        engine.add_dim_aligned(
            origin_x, origin_y, origin_x, origin_y + length_pallet,
            origin_x - 160.0, origin_y + length_pallet / 2.0,
            "PALLET_DIM", f"Length Pallet ({length_pallet:g})"
        )
        engine.add_dim_aligned(
            origin_x + total_dimensi, origin_y,
            origin_x + total_dimensi, origin_y + length_pallet,
            origin_x + total_dimensi + 160.0, origin_y + length_pallet / 2.0,
            "PALLET_DIM", f"Length Pallet ({length_pallet:g})"
        )
        if array_rows > 1:
            engine.add_dim_aligned(
                origin_x, origin_y, origin_x, origin_y + array_dimensi,
                origin_x - 420.0, origin_y + array_dimensi / 2.0,
                "PALLET_DIM", f"Array Dimensi ({array_dimensi:g})"
            )
            engine.add_dim_aligned(
                origin_x, origin_y, origin_x, origin_y + total_dimensi_array,
                origin_x - 660.0, origin_y + total_dimensi_array / 2.0,
                "PALLET_DIM", f"Total Dimensi Array = {total_dimensi_array:g} mm"
            )
        engine.add_dim_aligned(
            origin_x, origin_y, origin_x + total_dimensi, origin_y,
            origin_x + total_dimensi / 2.0, origin_y - 540.0,
            "PALLET_DIM", f"Total Dimensi = {total_dimensi:g} mm"
        )

    engine.zoom_extents()
    return {
        "total_dimensi": total_dimensi,
        "total_dimensi_array": total_dimensi_array,
        "vertical_clearance": array_dimensi - length_pallet,
    }


def build_racking_system(
    engine: AcadEngine,
    origin_x: float = 0.0,
    origin_y: float = 0.0,
    system_type: str = "LIFO",
    pallet_deep_count: int = 5,
    depth_pallet: float = 1000.0,
    length_pallet: float = 1200.0,
    d1: float = 200.0,
    d2: float = 50.0,
    array_dimensi: float = 1350.0,
    mpu_size: float = 80.0,
    span_beam: float = 1350.0,
    first_frame_depth: float = 1300.0,
    other_frame_depth: float = 1200.0,
    spacer_dim: float = 1200.0,
    aisle_rows: int = 2,
    pallet_height: float = 1500.0,
    pallet_load_kg: float = 1000.0,
    level_count: int = 4,
    show_beams: bool = True,
    include_dimensions: bool = True,
    include_section_details: bool = True,
) -> dict:
    """Menggambar Racking System LIFO/FIFO mengikuti aturan Pallet Array (D1>=200, D2>=50, Upright-Pallet>=75mm/sisi, MPU 80x60x1.5, Bracing L500/L600)."""
    min_count = 3 if system_type.upper() == "FIFO" else 2
    if pallet_deep_count < min_count or pallet_deep_count > 60:
        raise ValueError(f"Pallet Deep {system_type.upper()} harus antara {min_count} sampai 60.")
    if aisle_rows < 1 or aisle_rows > 50:
        raise ValueError("Baris Rack (Array) harus antara 1 sampai 50.")
    if d1 < 200:
        raise ValueError(f"Ketentuan Pallet Array: D1 ({d1} mm) minimal 200 mm.")
    if d2 < 50:
        raise ValueError(f"Ketentuan Pallet Array: D2 ({d2} mm) minimal 50 mm.")
    if array_dimensi < length_pallet:
        raise ValueError(f"Array Dimensi ({array_dimensi} mm) harus >= Length Pallet ({length_pallet} mm).")
    if mpu_size not in (80, 85, 95, 115):
        raise ValueError("MPU harus dipilih salah satu dari 80 (standar), 85, 95, atau 115 mm.")
    if span_beam < length_pallet + 150.0:
        raise ValueError(f"Jarak upright ke pallet min 75 mm per sisi: Span Beam Inner ({span_beam} mm) minimal {length_pallet + 150.0:g} mm.")

    engine.ensure_layer("RACK_FRAME", color_index=4)
    engine.ensure_layer("RACK_ANCHOR", color_index=1)
    engine.ensure_layer("RACK_BEAM", color_index=30)
    engine.ensure_layer("PALLET_OBJ", color_index=3)
    engine.ensure_layer("RACK_CENTER", color_index=7, linetype="CENTER")
    engine.ensure_layer("RACK_DIM", color_index=7)

    beam_w = 50.0
    is_fifo = system_type.upper() == "FIFO"
    pallet_xs, gaps = [], []
    cx = origin_x + beam_w
    for i in range(pallet_deep_count):
        pallet_xs.append(cx)
        cx += depth_pallet
        if i < pallet_deep_count - 1:
            is_d1 = (i == 0) or (is_fifo and i == pallet_deep_count - 2)
            gval = d1 if is_d1 else d2
            gaps.append(("D1" if is_d1 else "D2", cx, cx + gval, gval))
            cx += gval
    total_length = (cx + beam_w) - origin_x

    left_w = min(first_frame_depth, total_length / 2.0)
    right_w = min(first_frame_depth if is_fifo else other_frame_depth, total_length - left_w)
    int_start, int_end = origin_x + left_w, origin_x + total_length - right_w
    segments = [("first-frame", origin_x, left_w, False, "left-entry")]
    if int_end > int_start:
        cur = int_start
        nom_sp, min_tail = round(spacer_dim * 0.72), round(spacer_dim * 0.55)
        while int_end - (cur + nom_sp + other_frame_depth) >= min_tail:
            if int_end - (cur + nom_sp + other_frame_depth) <= spacer_dim and int_end - (cur + 2 * (nom_sp + other_frame_depth)) < min_tail:
                sp1 = round((int_end - cur - other_frame_depth) / 2.0)
                sp2 = int_end - (cur + sp1 + other_frame_depth)
                segments.append(("spacer", cur, sp1, False, "interior"))
                cur += sp1
                segments.append(("other-frame", cur, other_frame_depth, False, "interior"))
                cur += other_frame_depth
                if sp2 > 0:
                    segments.append(("spacer", cur, sp2, False, "interior"))
                break
            segments.append(("spacer", cur, nom_sp, False, "interior"))
            cur += nom_sp
            segments.append(("other-frame", cur, other_frame_depth, False, "interior"))
            cur += other_frame_depth
        else:
            rem = int_end - cur
            if rem > spacer_dim:
                sub_n = math.ceil(rem / spacer_dim)
                sc = cur
                for s in range(sub_n):
                    last = s == sub_n - 1
                    sw = (int_end - sc) if last else round(rem / sub_n)
                    segments.append(("spacer", sc, sw, not last, "interior"))
                    sc += sw
            elif rem > 0:
                segments.append(("spacer", cur, rem, False, "interior"))
    if right_w > 0:
        segments.append(("first-frame" if is_fifo else "other-frame", int_end, right_w, False, "right-exit" if is_fifo else "right-end"))

    def draw_footplate(px: float, py: float):
        created = [
            engine.draw_rect(px, py, mpu_size, mpu_size, "RACK_FRAME"),
            engine.draw_rect(px - 22.0, py - 17.5, mpu_size + 44.0, mpu_size + 35.0, "RACK_FRAME"),
        ]
        ax = px + mpu_size + 6.0
        for dy in (-mpu_size * 0.34, 0.0, mpu_size * 0.34):
            created.append(engine.draw_circle(ax, py + mpu_size / 2.0 + dy, 7.5, "RACK_ANCHOR"))
        return created

    row_pitch_y = max(span_beam + mpu_size, array_dimensi)
    inner_span = row_pitch_y - mpu_size
    rail_entities, bay_entities = [], []
    ry = origin_y
    beam_inner_h = max(200.0, row_pitch_y - mpu_size)
    stub_h = min(220.0, round(beam_inner_h * 0.17))

    bay_entities.append(
        engine.draw_line(
            origin_x - 80.0, ry + (row_pitch_y + mpu_size) / 2.0,
            origin_x + total_length + 80.0, ry + (row_pitch_y + mpu_size) / 2.0,
            "RACK_CENTER",
        )
    )
    for kind, sx, sw, has_single, side in segments:
        if kind in ("first-frame", "other-frame"):
            rail_entities.append(engine.draw_rect(sx, ry, sw, mpu_size, "RACK_FRAME"))
            rail_entities.extend(draw_footplate(sx, ry))
            rail_entities.extend(draw_footplate(sx + sw - mpu_size, ry))
            if show_beams:
                if side == "left-entry":
                    bay_entities.append(engine.draw_rect(sx, ry + mpu_size, beam_w, stub_h, "RACK_BEAM"))
                    bay_entities.append(engine.draw_rect(sx, ry + row_pitch_y - stub_h, beam_w, stub_h, "RACK_BEAM"))
                else:
                    bay_entities.append(engine.draw_rect(sx, ry + mpu_size, beam_w, beam_inner_h, "RACK_BEAM"))
                rbx = sx + sw - beam_w
                if side == "right-exit":
                    bay_entities.append(engine.draw_rect(rbx, ry + mpu_size, beam_w, stub_h, "RACK_BEAM"))
                    bay_entities.append(engine.draw_rect(rbx, ry + row_pitch_y - stub_h, beam_w, stub_h, "RACK_BEAM"))
                else:
                    bay_entities.append(engine.draw_rect(rbx, ry + mpu_size, beam_w, beam_inner_h, "RACK_BEAM"))
        if has_single:
            ux = sx + sw - mpu_size / 2.0
            rail_entities.extend(draw_footplate(ux, ry))
            if show_beams:
                bay_entities.append(engine.draw_rect(sx + sw - beam_w / 2.0, ry + mpu_size, beam_w, beam_inner_h, "RACK_BEAM"))

    pal_y = ry + mpu_size + (row_pitch_y - mpu_size - length_pallet) / 2.0
    for px in pallet_xs:
        bay_entities.append(engine.draw_rect(px, pal_y, depth_pallet, length_pallet, "PALLET_OBJ"))

    # Konsep array upright frame menyatu jadi 1 (aisle_rows + 1 level rail horizontal)
    for obj in rail_entities:
        engine.retry(lambda o=obj: o.ArrayRectangular(aisle_rows + 1, 1, 1, row_pitch_y, 0.0, 0.0))
    if aisle_rows > 1:
        for obj in bay_entities:
            engine.retry(lambda o=obj: o.ArrayRectangular(aisle_rows, 1, 1, row_pitch_y, 0.0, 0.0))

    total_array_depth = aisle_rows * row_pitch_y + mpu_size

    if include_dimensions:
        for kind, sx, sw, _, _ in segments:
            lbl = f"Depth Frame-First Frame ({sw:g})" if kind == "first-frame" else (f"Depth Frame-other frame ({sw:g})" if kind == "other-frame" else f"Spacer 1 dim ({sw:g})")
            engine.add_dim_aligned(sx, origin_y, sx + sw, origin_y, sx + sw / 2.0, origin_y - 220.0, "RACK_DIM", lbl)
        for gt, gx1, gx2, gv in gaps:
            engine.add_dim_aligned(gx1, origin_y, gx2, origin_y, (gx1 + gx2) / 2.0, origin_y - 360.0, "RACK_DIM", f"{gt}: {gv:g}")
        engine.add_dim_aligned(origin_x, origin_y, origin_x + total_length, origin_y, origin_x + total_length / 2.0, origin_y - 520.0, "RACK_DIM", f"Total {system_type} = {total_length:g} mm")
        engine.add_dim_aligned(origin_x, origin_y + mpu_size, origin_x, origin_y + row_pitch_y, origin_x - 220.0, origin_y + mpu_size + inner_span / 2.0, "RACK_DIM", f"span beam INNER ({inner_span:g})")
        engine.add_dim_aligned(origin_x, origin_y, origin_x, origin_y + mpu_size, origin_x - 220.0, origin_y - 160.0, "RACK_DIM", f"MPU {mpu_size:g}mm")
        side_clearance = (inner_span - length_pallet) / 2.0
        clr_x = (pallet_xs[0] if pallet_xs else origin_x + 50.0) + 190.0
        engine.add_dim_aligned(clr_x - 80.0, origin_y + mpu_size, clr_x - 80.0, pal_y, clr_x, origin_y - 60.0, "RACK_DIM", f"{side_clearance:g}")
        engine.add_dim_aligned(clr_x - 80.0, pal_y + length_pallet, clr_x - 80.0, origin_y + row_pitch_y, clr_x, origin_y + row_pitch_y + mpu_size + 60.0, "RACK_DIM", f"{side_clearance:g}")
        if aisle_rows > 1:
            engine.add_dim_aligned(origin_x, origin_y, origin_x, origin_y + total_array_depth, origin_x - 460.0, origin_y + total_array_depth / 2.0, "RACK_DIM", f"Total Array Rack = {total_array_depth:g} mm")

    if include_section_details:
        sec_y = origin_y - (level_count * (pallet_height + 350.0) + 3200.0)
        lpz = pallet_height + 350.0
        upright_h = 431.0 + (level_count - 1) * lpz + 269.0
        total_sec_h = 431.0 + (level_count - 1) * lpz + pallet_height
        front_bays = min(aisle_rows, 4)
        fv_x = origin_x + 3400.0
        pal_clr_x = (inner_span - length_pallet) / 2.0
        for ci in range(front_bays + 1):
            engine.draw_rect(fv_x + ci * (inner_span + mpu_size), sec_y, mpu_size, upright_h, "RACK_FRAME")
        for bi in range(front_bays):
            bx = fv_x + mpu_size + bi * (inner_span + mpu_size)
            for obj in [
                engine.draw_rect(bx, sec_y + 311.0, inner_span, 120.0, "RACK_BEAM"),
                engine.draw_rect(bx + pal_clr_x, sec_y + 431.0, length_pallet, pallet_height, "PALLET_OBJ"),
            ]:
                engine.retry(lambda o=obj: o.ArrayRectangular(level_count, 1, 1, lpz, 0.0, 0.0))
        sv_x = fv_x + front_bays * (inner_span + mpu_size) + 2800.0
        for kind, sx, sw, has_single, _ in segments:
            rsx = sv_x + (sx - origin_x)
            if kind in ("first-frame", "other-frame"):
                engine.draw_rect(rsx, sec_y, mpu_size, upright_h, "RACK_FRAME")
                engine.draw_rect(rsx + sw - mpu_size, sec_y, mpu_size, upright_h, "RACK_FRAME")
                fix_b = 115.0
                top_b = max(fix_b + 250.0, upright_h - 75.0)
                cur_b = fix_b
                xl, xr = rsx + mpu_size, rsx + sw - mpu_size
                engine.draw_line(xl, sec_y + fix_b, xr, sec_y + fix_b, "RACK_FRAME")
                if cur_b + 500.0 <= top_b - 250.0:
                    engine.draw_line(xl, sec_y + cur_b, xr, sec_y + cur_b + 500.0, "RACK_FRAME")
                    cur_b += 500.0
                    bi_s = 1
                    while cur_b + 600.0 <= top_b - 250.0:
                        ax, bx = (xl, xr) if bi_s % 2 == 0 else (xr, xl)
                        engine.draw_line(ax, sec_y + cur_b, bx, sec_y + cur_b + 600.0, "RACK_FRAME")
                        cur_b += 600.0
                        bi_s += 1
                engine.draw_line(xl, sec_y + cur_b, xr, sec_y + cur_b, "RACK_FRAME")
                engine.draw_line(xl, sec_y + top_b, xr, sec_y + top_b, "RACK_FRAME")
            elif has_single:
                engine.draw_rect(rsx + sw - mpu_size / 2.0, sec_y, mpu_size, upright_h, "RACK_FRAME")
        sv_objs = [engine.draw_rect(sv_x, sec_y + 311.0, total_length, 120.0, "RACK_BEAM")]
        for px in pallet_xs:
            sv_objs.append(engine.draw_rect(sv_x + (px - origin_x), sec_y + 431.0, depth_pallet, pallet_height, "PALLET_OBJ"))
        for obj in sv_objs:
            engine.retry(lambda o=obj: o.ArrayRectangular(level_count, 1, 1, lpz, 0.0, 0.0))
        engine.add_dim_aligned(sv_x, sec_y, sv_x + total_length, sec_y, sv_x + total_length / 2.0, sec_y - 360.0, "RACK_DIM", f"SIDE VIEW = {total_length:g} mm ({pallet_deep_count} Deep)")
        engine.add_dim_aligned(sv_x, sec_y, sv_x, sec_y + total_sec_h, sv_x - 380.0, sec_y + total_sec_h / 2.0, "RACK_DIM", f"{total_sec_h:g} (Upright {upright_h:g})")

    engine.zoom_extents()
    return {"total_length": total_length, "total_array_depth": total_array_depth, "pallet_count": pallet_deep_count * aisle_rows * level_count}


def build_flange(
    engine: AcadEngine,
    cx: float = 0.0,
    cy: float = 0.0,
    outer_diameter: float = 220.0,
    bore_diameter: float = 60.0,
    pcd: float = 170.0,
    bolt_count: int = 8,
    bolt_hole_diameter: float = 18.0,
    hub_diameter: float = 105.0,
    include_dimensions: bool = True,
):
    engine.ensure_layer("MECH_OBJ", color_index=3)
    engine.ensure_layer("MECH_CENTER", color_index=4, linetype="CENTER")
    engine.ensure_layer("MECH_DIM", color_index=7)

    engine.draw_circle(cx, cy, outer_diameter / 2.0, "MECH_OBJ")
    engine.draw_circle(cx, cy, hub_diameter / 2.0, "MECH_OBJ")
    engine.draw_circle(cx, cy, bore_diameter / 2.0, "MECH_OBJ")
    engine.draw_circle(cx, cy, pcd / 2.0, "MECH_CENTER")

    ext = outer_diameter * 0.58
    engine.draw_line(cx - ext, cy, cx + ext, cy, "MECH_CENTER")
    engine.draw_line(cx, cy - ext, cx, cy + ext, "MECH_CENTER")

    hole = engine.draw_circle(cx + pcd / 2.0, cy, bolt_hole_diameter / 2.0, "MECH_OBJ")
    if bolt_count > 1:
        engine.retry(lambda: hole.ArrayPolar(bolt_count, 2.0 * math.pi, engine.vt_point(cx, cy)))

    if include_dimensions:
        engine.add_dim_aligned(
            cx - outer_diameter / 2.0, cy, cx + outer_diameter / 2.0, cy,
            cx, cy - outer_diameter / 2.0 - 28.0, "MECH_DIM", f"OD {outer_diameter:g}"
        )
        engine.add_dim_aligned(
            cx - pcd / 2.0, cy, cx + pcd / 2.0, cy,
            cx, cy + outer_diameter / 2.0 + 24.0,
            "MECH_DIM", f"PCD {pcd:g} ({bolt_count}x Ø{bolt_hole_diameter:g})"
        )
    engine.zoom_extents()


def build_spur_gear(
    engine: AcadEngine,
    cx: float = 0.0,
    cy: float = 0.0,
    module: float = 4.0,
    teeth: int = 24,
    bore_diameter: float = 28.0,
    keyway_width: float = 8.0,
    keyway_depth: float = 3.3,
    include_dimensions: bool = True,
):
    engine.ensure_layer("GEAR_OBJ", color_index=3)
    engine.ensure_layer("GEAR_CENTER", color_index=4, linetype="CENTER")
    engine.ensure_layer("GEAR_DIM", color_index=7)

    pitch_d = module * teeth
    outer_r = (pitch_d + 2.0 * module) / 2.0
    root_r = (pitch_d - 2.5 * module) / 2.0
    pitch_r = pitch_d / 2.0

    pts = []
    step = 2.0 * math.pi / teeth
    for i in range(teeth):
        a0 = i * step
        for r, ang in [
            (root_r, a0 - step * 0.24),
            (pitch_r, a0 - step * 0.17),
            (outer_r, a0 - step * 0.10),
            (outer_r, a0 + step * 0.10),
            (pitch_r, a0 + step * 0.17),
            (root_r, a0 + step * 0.24),
        ]:
            pts.extend([cx + r * math.cos(ang), cy + r * math.sin(ang)])

    engine.draw_polyline(pts, "GEAR_OBJ", closed=True)
    engine.draw_circle(cx, cy, pitch_r, "GEAR_CENTER")
    engine.draw_circle(cx, cy, bore_diameter / 2.0, "GEAR_OBJ")
    engine.draw_rect(
        cx - keyway_width / 2.0,
        cy + bore_diameter / 2.0 - 0.5,
        keyway_width,
        keyway_depth + 0.5,
        "GEAR_OBJ",
    )

    if include_dimensions:
        engine.add_dim_aligned(
            cx - outer_r, cy, cx + outer_r, cy,
            cx, cy - outer_r - 24.0, "GEAR_DIM", f"OD {outer_r * 2:g} (Z={teeth}, m={module:g})"
        )
    engine.zoom_extents()


def build_stepped_shaft(
    engine: AcadEngine,
    origin_x: float = 0.0,
    origin_y: float = 0.0,
    total_length: float = 260.0,
    d1: float = 30.0,
    l1: float = 70.0,
    d2: float = 45.0,
    l2: float = 110.0,
    d3: float = 35.0,
    chamfer: float = 2.0,
    keyway_length: float = 55.0,
    include_dimensions: bool = True,
):
    engine.ensure_layer("SHAFT_OBJ", color_index=3)
    engine.ensure_layer("SHAFT_CENTER", color_index=4, linetype="CENTER")
    engine.ensure_layer("SHAFT_DIM", color_index=7)

    l3 = total_length - l1 - l2
    x0, x1, x2, x3 = origin_x, origin_x + l1, origin_x + l1 + l2, origin_x + total_length
    r1, r2, r3 = d1 / 2.0, d2 / 2.0, d3 / 2.0
    c = min(chamfer, r1 * 0.4, r3 * 0.4)

    pts = [
        x0 + c, origin_y + r1, x1, origin_y + r1, x1, origin_y + r2, x2, origin_y + r2,
        x2, origin_y + r3, x3 - c, origin_y + r3, x3, origin_y + r3 - c, x3, origin_y - r3 + c,
        x3 - c, origin_y - r3, x2, origin_y - r3, x2, origin_y - r2, x1, origin_y - r2,
        x1, origin_y - r1, x0 + c, origin_y - r1, x0, origin_y - r1 + c, x0, origin_y + r1 - c,
    ]
    engine.draw_polyline(pts, "SHAFT_OBJ", closed=True)
    engine.draw_line(x1, origin_y - r1, x1, origin_y + r1, "SHAFT_OBJ")
    engine.draw_line(x2, origin_y - r2, x2, origin_y + r2, "SHAFT_OBJ")
    engine.draw_line(x0 - 15.0, origin_y, x3 + 15.0, origin_y, "SHAFT_CENTER")
    engine.draw_rect(x3 - keyway_length - 6.0, origin_y - r3 * 0.22, keyway_length, r3 * 0.44, "SHAFT_OBJ")

    if include_dimensions:
        engine.add_dim_aligned(x0, origin_y - r2, x3, origin_y - r2, (x0 + x3) / 2, origin_y - r2 - 40.0, "SHAFT_DIM", f"Total={total_length:g} (L3={l3:g})")
    engine.zoom_extents()


def build_l_bracket(
    engine: AcadEngine,
    origin_x: float = 0.0,
    origin_y: float = 0.0,
    base_length: float = 140.0,
    vertical_height: float = 120.0,
    width: float = 80.0,
    thickness: float = 12.0,
    hole_diameter: float = 14.0,
    hole_count_per_leg: int = 2,
    gusset_size: float = 55.0,
    include_dimensions: bool = True,
):
    engine.ensure_layer("BRACKET_OBJ", color_index=3)
    engine.ensure_layer("BRACKET_DIM", color_index=7)

    pts = [
        origin_x, origin_y,
        origin_x + base_length, origin_y,
        origin_x + base_length, origin_y + thickness,
        origin_x + thickness, origin_y + thickness,
        origin_x + thickness, origin_y + vertical_height,
        origin_x, origin_y + vertical_height,
    ]
    engine.draw_polyline(pts, "BRACKET_OBJ", closed=True)
    if gusset_size > 0:
        engine.draw_line(
            origin_x + thickness, origin_y + thickness + gusset_size,
            origin_x + thickness + gusset_size, origin_y + thickness,
            "BRACKET_OBJ",
        )

    plan_y = origin_y - width - 60.0
    engine.draw_rect(origin_x, plan_y, base_length, width, "BRACKET_OBJ")
    engine.draw_rect(origin_x, plan_y, thickness, width, "BRACKET_OBJ")
    hx = origin_x + thickness + (base_length - thickness) * 0.55
    step_y = width / (hole_count_per_leg + 1)
    for i in range(1, hole_count_per_leg + 1):
        engine.draw_circle(hx, plan_y + i * step_y, hole_diameter / 2.0, "BRACKET_OBJ")

    if include_dimensions:
        engine.add_dim_aligned(origin_x, origin_y, origin_x + base_length, origin_y, origin_x + base_length / 2, origin_y - 25.0, "BRACKET_DIM", f"Base={base_length:g}")
    engine.zoom_extents()
`,
  },
  {
    id: 'acad_gui_palette',
    filename: 'acad_gui_palette.py',
    language: 'python',
    title: 'Antarmuka GUI Mengambang di AutoCAD',
    description:
      'Aplikasi UI Tkinter intuitif yang dipanggil langsung dari perintah PYMENU di AutoCAD. Mendukung Always-on-Top, pilih koordinat klik di layar AutoCAD, validasi D1>=200/D2>=50, dan kalkulasi Total Dimensi real-time.',
    content: `"""
acad_gui_palette.py
Antarmuka Pengguna (Floating Palette) yang berjalan langsung mendampingi AutoCAD.
Dapat dijalankan lewat perintah AutoCAD: PYMENU (melalui acad_pymenu.lsp)
atau langsung dari terminal: python acad_gui_palette.py
"""

import sys
import tkinter as tk
from tkinter import ttk, messagebox

from acad_connector import AcadEngine, AcadConnectionError
from mechanical_components import (
    build_pallet_rack_array,
    build_racking_system,
    build_flange,
    build_spur_gear,
    build_stepped_shaft,
    build_l_bracket,
)


class AutoCADPyPalette(tk.Tk):
    def __init__(self, initial_tab: str = "lifo"):
        super().__init__()
        self.title("AutoCAD PyStudio — Menu Otomasi Gambar Teknik")
        self.geometry("440x760")
        self.resizable(False, False)
        self.configure(bg="#0F172A")
        self.attributes("-topmost", True)

        self.origin_x = tk.DoubleVar(value=0.0)
        self.origin_y = tk.DoubleVar(value=0.0)
        self.include_dim = tk.BooleanVar(value=True)
        self.topmost_var = tk.BooleanVar(value=True)

        self._setup_styles()
        self._build_header()
        self._build_origin_bar()
        self._build_tabs(initial_tab)
        self._build_footer_status()

    def _setup_styles(self):
        style = ttk.Style(self)
        style.theme_use("clam")
        style.configure("TNotebook", background="#0F172A", borderwidth=0)
        style.configure("TNotebook.Tab", background="#1E293B", foreground="#CBD5E1", padding=(10, 6), font=("Segoe UI", 9, "bold"))
        style.map("TNotebook.Tab", background=[("selected", "#1D4ED8")], foreground=[("selected", "#FFFFFF")])
        style.configure("Card.TFrame", background="#1E293B")
        style.configure("TLabel", background="#1E293B", foreground="#E2E8F0", font=("Segoe UI", 9))
        style.configure("TCheckbutton", background="#0F172A", foreground="#CBD5E1", font=("Segoe UI", 9))

    def _build_header(self):
        top = tk.Frame(self, bg="#0F172A", padx=14, pady=10)
        top.pack(fill="x")
        tk.Label(top, text="AutoCAD PyStudio Menu", bg="#0F172A", fg="#F8FAFC", font=("Segoe UI", 12, "bold")).pack(side="left")
        ttk.Checkbutton(
            top, text="Selalu di Atas", variable=self.topmost_var,
            command=lambda: self.attributes("-topmost", self.topmost_var.get())
        ).pack(side="right")

    def _build_origin_bar(self):
        bar = tk.Frame(self, bg="#1E293B", padx=12, pady=8, highlightbackground="#334155", highlightthickness=1)
        bar.pack(fill="x", padx=14, pady=(0, 8))
        tk.Label(bar, text="Titik Sisip (X, Y):", bg="#1E293B", fg="#94A3B8", font=("Segoe UI", 9)).grid(row=0, column=0, sticky="w")
        tk.Entry(bar, textvariable=self.origin_x, width=8, bg="#0F172A", fg="#F8FAFC", insertbackground="#F8FAFC", relief="flat").grid(row=0, column=1, padx=4)
        tk.Entry(bar, textvariable=self.origin_y, width=8, bg="#0F172A", fg="#F8FAFC", insertbackground="#F8FAFC", relief="flat").grid(row=0, column=2, padx=4)
        tk.Button(
            bar, text="Klik di AutoCAD", command=self._pick_origin,
            bg="#334155", fg="#F8FAFC", relief="flat", padx=8, pady=3, cursor="hand2"
        ).grid(row=0, column=3, padx=(8, 0))

    def _pick_origin(self):
        try:
            engine = AcadEngine()
            self.attributes("-topmost", False)
            x, y = engine.pick_point_in_autocad()
            self.origin_x.set(round(x, 2))
            self.origin_y.set(round(y, 2))
            self.status_var.set(f"Titik sisip dipilih: ({x:.1f}, {y:.1f})")
        except Exception as exc:
            messagebox.showerror("AutoCAD COM", str(exc))
        finally:
            self.attributes("-topmost", self.topmost_var.get())

    def _add_field(self, parent, row: int, label: str, var):
        ttk.Label(parent, text=label).grid(row=row, column=0, sticky="w", pady=4, padx=10)
        entry = tk.Entry(parent, textvariable=var, width=16, bg="#0F172A", fg="#F8FAFC", insertbackground="#F8FAFC", relief="flat")
        entry.grid(row=row, column=1, sticky="e", pady=4, padx=10)
        return entry

    def _build_tabs(self, initial_tab: str):
        self.nb = ttk.Notebook(self)
        self.nb.pack(fill="both", expand=True, padx=14, pady=4)

        # Tab 1: LIFO & FIFO Racking System (Ketentuan Pallet & Rack Array + Beam Orange + Upright Cyan)
        t_rack = ttk.Frame(self.nb, style="Card.TFrame")
        self.nb.add(t_rack, text="LIFO / FIFO")
        self.r_sys = tk.StringVar(value="LIFO")
        self.p_depth = tk.DoubleVar(value=1000)
        self.p_length = tk.DoubleVar(value=1200)
        self.p_d1 = tk.DoubleVar(value=200)
        self.p_d2 = tk.DoubleVar(value=50)
        self.p_arr = tk.DoubleVar(value=1350)
        self.r_count = tk.IntVar(value=5)
        self.r_mpu = tk.IntVar(value=80)
        self.r_span = tk.DoubleVar(value=1350)
        self.r_first = tk.DoubleVar(value=1300)
        self.r_other = tk.DoubleVar(value=1200)
        self.r_spacer = tk.DoubleVar(value=1200)
        self.r_rows = tk.IntVar(value=2)
        self.p_height = tk.DoubleVar(value=1500)
        self.p_load = tk.DoubleVar(value=1000)
        self.r_levels = tk.IntVar(value=4)
        self.include_sec = tk.BooleanVar(value=True)
        self._last_p_len = 1200.0
        self.p_length.trace_add("write", self._on_pallet_len_change)

        ttk.Label(t_rack, text="Sistem Rack:").grid(row=0, column=0, sticky="w", padx=10, pady=3)
        sys_box = ttk.Combobox(t_rack, textvariable=self.r_sys, values=["LIFO", "FIFO"], state="readonly", width=13)
        sys_box.grid(row=0, column=1, sticky="e", padx=10, pady=3)
        ttk.Label(t_rack, text="MPU 11 (80x60x1.5):").grid(row=1, column=0, sticky="w", padx=10, pady=3)
        mpu_box = ttk.Combobox(t_rack, textvariable=self.r_mpu, values=[80], state="readonly", width=13)
        mpu_box.grid(row=1, column=1, sticky="e", padx=10, pady=3)
        self._add_field(t_rack, 2, "Depth Pallet (mm):", self.p_depth)
        self._add_field(t_rack, 3, "Length Pallet (mm):", self.p_length)
        self._add_field(t_rack, 4, "Tinggi Pallet (mm):", self.p_height)
        self._add_field(t_rack, 5, "Beban / Level (Kg / HPL):", self.p_load)
        self._add_field(t_rack, 6, "Level Atas (HPL max 12):", self.r_levels)
        self._add_field(t_rack, 7, "D1 / D2 (min 200/50):", self.p_d1)
        self._add_field(t_rack, 8, "Array Dimensi (mm):", self.p_arr)
        self._add_field(t_rack, 9, "Pallet Deep (max 60):", self.r_count)
        self._add_field(t_rack, 10, "Span Beam Inner (mm):", self.r_span)
        self._add_field(t_rack, 11, "First / Other Frame:", self.r_first)
        self._add_field(t_rack, 12, "Baris Bay Array (max 50):", self.r_rows)
        tk.Button(
            t_rack, text="Gambar LIFO / FIFO Racking", command=self._run_racking,
            bg="#EA580C", fg="#FFFFFF", font=("Segoe UI", 10, "bold"), relief="flat", pady=8, cursor="hand2"
        ).grid(row=13, column=0, columnspan=2, sticky="ew", padx=10, pady=8)

        # Tab 2: Flange
        t_flange = ttk.Frame(self.nb, style="Card.TFrame")
        self.nb.add(t_flange, text="Flange")
        self.f_od = tk.DoubleVar(value=220)
        self.f_id = tk.DoubleVar(value=60)
        self.f_pcd = tk.DoubleVar(value=170)
        self.f_bolts = tk.IntVar(value=8)
        self.f_hole = tk.DoubleVar(value=18)
        self.f_hub = tk.DoubleVar(value=105)
        self._add_field(t_flange, 0, "Outer Diameter (mm):", self.f_od)
        self._add_field(t_flange, 1, "Bore Diameter (mm):", self.f_id)
        self._add_field(t_flange, 2, "PCD Baut (mm):", self.f_pcd)
        self._add_field(t_flange, 3, "Jumlah Baut:", self.f_bolts)
        self._add_field(t_flange, 4, "Diameter Lubang (mm):", self.f_hole)
        self._add_field(t_flange, 5, "Hub Diameter (mm):", self.f_hub)
        tk.Button(
            t_flange, text="Gambar Flange di AutoCAD", command=self._run_flange,
            bg="#1D4ED8", fg="#FFFFFF", font=("Segoe UI", 10, "bold"), relief="flat", pady=8, cursor="hand2"
        ).grid(row=6, column=0, columnspan=2, sticky="ew", padx=10, pady=12)

        # Tab 3: Spur Gear
        t_gear = ttk.Frame(self.nb, style="Card.TFrame")
        self.nb.add(t_gear, text="Spur Gear")
        self.g_mod = tk.DoubleVar(value=4)
        self.g_z = tk.IntVar(value=24)
        self.g_bore = tk.DoubleVar(value=28)
        self.g_kw = tk.DoubleVar(value=8)
        self.g_kd = tk.DoubleVar(value=3.3)
        self._add_field(t_gear, 0, "Modul Gigi m (mm):", self.g_mod)
        self._add_field(t_gear, 1, "Jumlah Gigi (Z):", self.g_z)
        self._add_field(t_gear, 2, "Diameter Poros (mm):", self.g_bore)
        self._add_field(t_gear, 3, "Lebar Pasak (mm):", self.g_kw)
        self._add_field(t_gear, 4, "Dalam Pasak (mm):", self.g_kd)
        tk.Button(
            t_gear, text="Gambar Spur Gear di AutoCAD", command=self._run_gear,
            bg="#1D4ED8", fg="#FFFFFF", font=("Segoe UI", 10, "bold"), relief="flat", pady=8, cursor="hand2"
        ).grid(row=5, column=0, columnspan=2, sticky="ew", padx=10, pady=12)

        # Tab 4: Stepped Shaft & Bracket
        t_other = ttk.Frame(self.nb, style="Card.TFrame")
        self.nb.add(t_other, text="Shaft & Bracket")
        self.s_len = tk.DoubleVar(value=260)
        self.s_d1 = tk.DoubleVar(value=30)
        self.s_d2 = tk.DoubleVar(value=45)
        self.s_d3 = tk.DoubleVar(value=35)
        self._add_field(t_other, 0, "Panjang Shaft (mm):", self.s_len)
        self._add_field(t_other, 1, "Diameter D1 (mm):", self.s_d1)
        self._add_field(t_other, 2, "Diameter D2 (mm):", self.s_d2)
        self._add_field(t_other, 3, "Diameter D3 (mm):", self.s_d3)
        tk.Button(
            t_other, text="Gambar Stepped Shaft", command=self._run_shaft,
            bg="#1D4ED8", fg="#FFFFFF", font=("Segoe UI", 9, "bold"), relief="flat", pady=7
        ).grid(row=4, column=0, columnspan=2, sticky="ew", padx=10, pady=8)
        tk.Button(
            t_other, text="Gambar L-Bracket Standar", command=self._run_bracket,
            bg="#0F766E", fg="#FFFFFF", font=("Segoe UI", 9, "bold"), relief="flat", pady=7
        ).grid(row=5, column=0, columnspan=2, sticky="ew", padx=10, pady=4)

        tab_map = {"lifo": 0, "fifo": 0, "flange": 1, "gear": 2, "shaft": 3, "bracket": 3}
        if initial_tab in tab_map:
            self.nb.select(tab_map[initial_tab])
            if initial_tab == "fifo":
                self.r_sys.set("FIFO")
                self.r_count.set(6)

    def _build_footer_status(self):
        foot = tk.Frame(self, bg="#0F172A", padx=14, pady=8)
        foot.pack(fill="x")
        ttk.Checkbutton(foot, text="Sertakan Dimensi Otomatis", variable=self.include_dim).pack(anchor="w")
        self.status_var = tk.StringVar(value="Siap terhubung ke AutoCAD ActiveDocument.")
        tk.Label(foot, textvariable=self.status_var, bg="#0F172A", fg="#94A3B8", font=("Segoe UI", 8)).pack(anchor="w", pady=(4, 0))

    def _exec(self, fn):
        try:
            engine = AcadEngine()
            fn(engine)
            self.status_var.set("Berhasil digambar di AutoCAD ModelSpace.")
        except AcadConnectionError as exc:
            messagebox.showwarning("Koneksi AutoCAD", str(exc))
        except Exception as exc:
            messagebox.showerror("Validasi / Eksekusi", str(exc))

    def _on_pallet_len_change(self, *_args):
        try:
            new_len = float(self.p_length.get())
            if new_len < 100:
                return
            old_len = max(100.0, self._last_p_len)
            prev_span = float(self.r_span.get())
            gap_total = max(150.0, prev_span - old_len)
            next_span = new_len + gap_total
            self.r_span.set(next_span)
            if float(self.p_arr.get()) <= old_len + gap_total:
                self.p_arr.set(next_span)
            self._last_p_len = new_len
        except (tk.TclError, ValueError):
            pass

    def _run_racking(self):
        self._exec(lambda eng: build_racking_system(
            eng, self.origin_x.get(), self.origin_y.get(),
            self.r_sys.get(), self.r_count.get(),
            self.p_depth.get(), self.p_length.get(),
            self.p_d1.get(), self.p_d2.get(), self.p_arr.get(),
            self.r_mpu.get(), self.r_span.get(),
            self.r_first.get(), self.r_other.get(), self.r_spacer.get(),
            self.r_rows.get(), self.p_height.get(), self.p_load.get(),
            self.r_levels.get(), include_dimensions=self.include_dim.get(),
            include_section_details=self.include_sec.get()
        ))

    def _run_flange(self):
        self._exec(lambda eng: build_flange(
            eng, self.origin_x.get(), self.origin_y.get(),
            self.f_od.get(), self.f_id.get(), self.f_pcd.get(),
            self.f_bolts.get(), self.f_hole.get(), self.f_hub.get(), self.include_dim.get()
        ))

    def _run_gear(self):
        self._exec(lambda eng: build_spur_gear(
            eng, self.origin_x.get(), self.origin_y.get(),
            self.g_mod.get(), self.g_z.get(), self.g_bore.get(),
            self.g_kw.get(), self.g_kd.get(), self.include_dim.get()
        ))

    def _run_shaft(self):
        self._exec(lambda eng: build_stepped_shaft(
            eng, self.origin_x.get(), self.origin_y.get(),
            total_length=self.s_len.get(), d1=self.s_d1.get(),
            d2=self.s_d2.get(), d3=self.s_d3.get(), include_dimensions=self.include_dim.get()
        ))

    def _run_bracket(self):
        self._exec(lambda eng: build_l_bracket(
            eng, self.origin_x.get(), self.origin_y.get(),
            include_dimensions=self.include_dim.get()
        ))


if __name__ == "__main__":
    tab = sys.argv[1] if len(sys.argv) > 1 else "lifo"
    app = AutoCADPyPalette(initial_tab=tab)
    app.mainloop()
`,
  },
  {
    id: 'acad_pymenu_lsp',
    filename: 'acad_pymenu.lsp',
    language: 'lisp',
    title: 'AutoLISP Loader & Menu Bar AutoCAD',
    description:
      'Muat file ini via perintah APPLOAD di AutoCAD agar Anda bisa langsung mengetik PYMENU, PYLIFO, PYFIFO, PYFLANGE, PYGEAR, atau membuka menu pulldown "PyStudio" langsung dari bilah menu AutoCAD.',
    content: `;;; acad_pymenu.lsp
;;; Muat melalui perintah APPLOAD di AutoCAD (masukkan ke Startup Suite agar otomatis aktif)
;;; Ubah *PYSTUDIO-DIR* sesuai lokasi folder modul Python Anda di Windows.

(setq *PYSTUDIO-DIR* "C:\\\\AutoCAD_PyStudio")
(setq *PYTHON-EXE* "pythonw.exe")

(defun _pystudio-launch (tab / script cmd)
  (setq script (strcat *PYSTUDIO-DIR* "\\\\acad_gui_palette.py"))
  (if (findfile script)
    (progn
      (startapp *PYTHON-EXE* (strcat "\\"" script "\\" " tab))
      (princ (strcat "\\n[PyStudio] Membuka modul antarmuka (" tab ")..."))
    )
    (alert (strcat "File acad_gui_palette.py tidak ditemukan di: " *PYSTUDIO-DIR* "\\nEdit variabel *PYSTUDIO-DIR* di acad_pymenu.lsp."))
  )
  (princ)
)

;; Perintah langsung di Command Line AutoCAD
(defun c:PYMENU () (_pystudio-launch "lifo"))
(defun c:PYLIFO () (_pystudio-launch "lifo"))
(defun c:PYFIFO () (_pystudio-launch "fifo"))
(defun c:PYFLANGE () (_pystudio-launch "flange"))
(defun c:PYGEAR () (_pystudio-launch "gear"))
(defun c:PYSHAFT () (_pystudio-launch "shaft"))

(princ "\\n[AutoCAD PyStudio] Modul siap! Ketik PYMENU, PYLIFO, PYFIFO, PYFLANGE, PYGEAR, atau PYSHAFT.\\n")
(princ)
`,
  },
  {
    id: 'requirements_txt',
    filename: 'requirements.txt',
    language: 'text',
    title: 'Dependensi Python',
    description: 'Dependensi minimal yang ringan dan stabil untuk Windows + AutoCAD COM API.',
    content: `pywin32>=306
`,
  },
  {
    id: 'readme_md',
    filename: 'README.md',
    language: 'markdown',
    title: 'Dokumentasi Modul',
    description: 'Ringkasan struktur folder dan instruksi cepat menjalankan AutoCAD PyStudio.',
    content: `# AutoCAD PyStudio — Modul Otomasi Python

## Struktur File
- \`acad_connector.py\`: Mesin koneksi ActiveX/COM AutoCAD dengan retry otomatis.
- \`mechanical_components.py\`: Generator gambar teknik parametrik (LIFO & FIFO Racking System dengan aturan Pallet & Rack Array, Flange, Spur Gear, Stepped Shaft, L-Bracket).
- \`acad_gui_palette.py\`: Antarmuka desktop floating yang dapat dibuka langsung dari AutoCAD.
- \`acad_pymenu.lsp\`: Script AutoLISP untuk mendaftarkan perintah \`PYMENU\`, \`PYLIFO\`, \`PYFIFO\`, \`PYFLANGE\`, \`PYGEAR\`, \`PYSHAFT\` di AutoCAD.

## Instalasi Singkat
1. Ekstrak seluruh file ke \`C:\\AutoCAD_PyStudio\`.
2. Jalankan: \`pip install -r requirements.txt\`
3. Buka AutoCAD, ketik \`APPLOAD\`, pilih \`acad_pymenu.lsp\`.
4. Ketik \`PYMENU\` pada command bar AutoCAD untuk membuka menu visual.
`,
  },
];
