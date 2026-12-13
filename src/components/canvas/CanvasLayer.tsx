"use client";

import { useEffect, useState, type ComponentType } from "react";
import { world } from "@/components/world";

/** Where the 3D goes: fixed between the stages' back and front panels. It is 100lvh tall so
 *  a phone's URL bar can slide without resizing it. */
export function CanvasLayer() {
  const [World, setWorld] = useState<ComponentType | null>(null);
  useEffect(() => void world?.then((loaded) => setWorld(() => loaded.World)), []);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-10 h-lvh" aria-hidden>
      {World && <World />}
    </div>
  );
}
