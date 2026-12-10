"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  /** Si défini, l'utilisateur doit taper ce mot pour confirmer. */
  confirmWord?: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

/** Boîte de confirmation accessible, remplace window.confirm(). */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirmer",
  confirmWord,
  destructive = true,
  onConfirm,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const blocked = Boolean(confirmWord) && typed.trim() !== confirmWord;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onOpenChange(false);
      setTyped("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setTyped("");
        onOpenChange(o);
      }}
    >
      <DialogContent className="bg-gray-900/95 backdrop-blur-xl border-red-500/30">
        <DialogHeader>
          <DialogTitle className={destructive ? "text-red-400" : "text-white"}>{title}</DialogTitle>
          <DialogDescription className="text-gray-400">{description}</DialogDescription>
        </DialogHeader>
        {confirmWord && (
          <Input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={`Tapez « ${confirmWord} » pour confirmer`}
            aria-label={`Tapez ${confirmWord} pour confirmer`}
            className="bg-gray-800/50 border-red-500/30 text-white"
          />
        )}
        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-gray-500/30 text-gray-300 hover:bg-gray-500/20 bg-transparent"
          >
            Annuler
          </Button>
          <Button
            disabled={blocked || busy}
            onClick={handleConfirm}
            className={destructive ? "bg-red-500 hover:bg-red-600 text-white" : "bg-violet-500 hover:bg-violet-600 text-white"}
          >
            {busy ? "..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
