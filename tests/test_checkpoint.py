import pytest

from bangkok_restaurant_collector.checkpoint import FingerprintMismatchError, Progress, load_or_create_progress, save_progress_atomic


def test_checkpoint_loading_and_saving(tmp_path) -> None:
    path = tmp_path / "progress.json"
    progress = Progress("fp", ["a"])
    progress.completed_cell_ids.append("a")
    save_progress_atomic(path, progress)
    loaded = load_or_create_progress(path, fingerprint="fp", initial_cell_ids=["a"])
    assert loaded.completed_cell_ids == ["a"]


def test_configuration_fingerprint_mismatch(tmp_path) -> None:
    path = tmp_path / "progress.json"
    save_progress_atomic(path, Progress("fp1", ["a"]))
    with pytest.raises(FingerprintMismatchError):
        load_or_create_progress(path, fingerprint="fp2", initial_cell_ids=["a"])
