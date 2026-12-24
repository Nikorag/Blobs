"use client";

import { Sheet } from "./Sheet";

interface Props {
  open: boolean;
  title: string;
  body: string;
  confirm: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** "Are you sure?" in the game's own style. */
export function ConfirmSheet({ open, title, body, confirm, onConfirm, onClose }: Props) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <p className="text-muted">{body}</p>
      <div className="mt-5 flex gap-3 pb-2">
        <button className="btn btn-ghost flex-1" onClick={onClose} data-pad-default>
          Keep playing
        </button>
        <button
          className="btn btn-danger flex-1"
          onClick={() => {
            onClose();
            onConfirm();
          }}
        >
          {confirm}
        </button>
      </div>
    </Sheet>
  );
}
