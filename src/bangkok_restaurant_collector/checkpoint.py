"""Atomic checkpoint persistence and resume validation."""

from __future__ import annotations

import json
import os
import tempfile
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


@dataclass
class Progress:
    """Serializable progress checkpoint."""

    configuration_fingerprint: str
    initial_grid_cell_ids: list[str]
    queued_subdivision_cell_ids: list[str] = field(default_factory=list)
    completed_cell_ids: list[str] = field(default_factory=list)
    failed_cell_ids: list[str] = field(default_factory=list)
    saturated_cell_ids: list[str] = field(default_factory=list)
    request_count: int = 0
    accepted_place_count: int = 0
    started_timestamp: str = field(default_factory=lambda: _now_iso())
    most_recent_update_timestamp: str = field(default_factory=lambda: _now_iso())

    def touch(self) -> None:
        """Update the modification timestamp."""
        self.most_recent_update_timestamp = _now_iso()


class FingerprintMismatchError(RuntimeError):
    """Raised when existing progress belongs to a different configuration."""


def load_or_create_progress(
    path: Path,
    *,
    fingerprint: str,
    initial_cell_ids: list[str],
    reset: bool = False,
) -> Progress:
    """Load progress if compatible, otherwise create a new checkpoint."""
    if reset and path.exists():
        path.unlink()
    if not path.exists():
        return Progress(configuration_fingerprint=fingerprint, initial_grid_cell_ids=initial_cell_ids)
    data = json.loads(path.read_text(encoding="utf-8"))
    progress = Progress(**data)
    if progress.configuration_fingerprint != fingerprint:
        raise FingerprintMismatchError(
            "Existing progress.json was created with a different search configuration. "
            "Use --reset-progress to start a new run."
        )
    return progress


def save_progress_atomic(path: Path, progress: Progress) -> None:
    """Atomically persist progress JSON."""
    progress.touch()
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(asdict(progress), handle, indent=2, sort_keys=True)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_name, path)
    finally:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
