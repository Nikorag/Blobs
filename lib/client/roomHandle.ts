import type { BotMove } from "@/lib/ai/types";
import type { Action, RoomView } from "@/lib/game/types";
import type { RoomStatus } from "./useRoom";

/** What the game screens need from a room, whether it lives on the server or in the browser. */
export interface RoomHandle {
  view: RoomView | null;
  status: RoomStatus;
  error: string | null;
  clearError: () => void;
  busy: boolean;
  act: (action: Action) => Promise<boolean>;
  refresh: () => void;
  serverNow: () => number;
  /** Present for a game against the computer. */
  solo?: {
    /** Throw the game away. */
    quit: () => void;
    /** What a strong player would do in your seat right now, or null if it isn't your turn. */
    hint: () => Promise<BotMove | null>;
  };
}
