"use client";

import { useEffect, useState } from "react";
import { STATIONS, registerStations, type Station } from "@/data/stations";

/* One catalog fetch per page load, shared by every StationInput. While it is
   in flight (or if the backend is unreachable) the curated list is used, so the
   dropdown is never empty. */

let cached: Station[] | null = null;
let inflight: Promise<Station[]> | null = null;

function apply(list: Station[]): Station[] {
  registerStations(list);
  cached = list;
  return list;
}

export function loadStations(): Promise<Station[]> {
  if (cached) return Promise.resolve(cached);
  if (!inflight) {
    inflight = fetch("/api/stations")
      .then(async (res) => {
        if (!res.ok) return STATIONS;
        const data = (await res.json()) as { stations?: Station[] };
        const list = (data.stations ?? []).filter((s) => s?.code && s?.name);
        return list.length > STATIONS.length ? list : STATIONS;
      })
      .catch(() => STATIONS)
      .then((list) => {
        inflight = null;
        return apply(list);
      });
  }
  return inflight;
}

export function useStationCatalog(): Station[] {
  const [list, setList] = useState<Station[]>(cached ?? STATIONS);

  useEffect(() => {
    let alive = true;
    loadStations().then((stations) => {
      if (alive) setList(stations);
    });
    return () => {
      alive = false;
    };
  }, []);

  return list;
}
