"use client";

import { useTransition } from "react";
import { toggleTask } from "@/lib/actions";
import { Check } from "lucide-react";

export function TaskCheck({ id, done }: { id: string; done: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      onClick={() => start(() => toggleTask(id, !done) as never)}
      disabled={pending}
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
        done ? "border-brand-500 bg-brand-500 text-white" : "border-slate-300 bg-white hover:border-brand-400"
      } ${pending ? "opacity-50" : ""}`}
    >
      {done && <Check size={13} />}
    </button>
  );
}
