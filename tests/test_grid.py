from bangkok_restaurant_collector.grid import generate_grid, longitude_step_degrees
from bangkok_restaurant_collector.models import BoundingBox, GridCell


def test_grid_generation_creates_cells() -> None:
    cells = generate_grid(BoundingBox(13.45, 100.30, 13.48, 100.34), 1.5)
    assert cells
    assert cells[0].cell_id == "d0-r0000-c0000"
    assert cells[0].center_lat > cells[0].min_lat


def test_longitude_scaling_by_latitude() -> None:
    equator = longitude_step_degrees(1.5, 0)
    bangkok = longitude_step_degrees(1.5, 13.75)
    assert bangkok > equator


def test_cell_search_radius_calculation() -> None:
    cell = GridCell("x", 0, 1, 0, 1, 0.5, 0.5, 1.5)
    assert round(cell.radius_meters(25), 2) == round((2**0.5 * 1500 / 2) + 25, 2)
