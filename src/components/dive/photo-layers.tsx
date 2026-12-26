/* ---------------------------------------------------------------------------
   Photo layers for the scroll-dive hero.

   The scene is built from the two photographs supplied with the original
   stand-alone hero: a grand station hall at dusk and a commuter train at a
   platform. Every layer reuses one of those two frames; the engine separates
   them with parallax, band masks and soft bottom fades, so the dive reads as a
   single continuous camera move rather than a stack of images.

   Layer names match the keys in engine.ts exactly (data-dive="…").
--------------------------------------------------------------------------- */

import type { CSSProperties } from "react";

const STATION_HALL = "/dive/station-hall.jpg";
const COMMUTER_TRAIN = "/dive/commuter-train.jpg";

type PhotoLayerProps = {
  /** engine key — omit for images that are only composed inside a cave */
  name?: string;
  src: string;
  className?: string;
  style?: CSSProperties;
};

function PhotoLayer({ name, src, className, style }: PhotoLayerProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- decorative parallax layers, not content images
    <img
      {...(name ? { "data-dive": name } : {})}
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      loading="eager"
      className={className}
      style={style}
    />
  );
}

/* 1. SKY — the hall photograph is the opaque backdrop of the whole scene */
export function SkyPhoto() {
  return <PhotoLayer name="sky" src={STATION_HALL} />;
}

/* 2. SIDE — station wings, masked at the bottom by the engine */
export function SidePhoto() {
  return <PhotoLayer name="side" src={STATION_HALL} />;
}

/* 3. STAIRS BASE + depth bands — the train platform supplies the steps */
export function StairsBasePhoto() {
  return <PhotoLayer name="stairsBase" src={COMMUTER_TRAIN} />;
}

export function HallPhoto() {
  return <PhotoLayer name="hall" src={COMMUTER_TRAIN} />;
}

export function StairsBand2Photo() {
  return <PhotoLayer name="stairs2" src={COMMUTER_TRAIN} />;
}

export function PeopleBand2Photo() {
  return <PhotoLayer name="people2" src={COMMUTER_TRAIN} />;
}

export function StairsBand3Photo() {
  return <PhotoLayer name="stairs3" src={COMMUTER_TRAIN} />;
}

export function PeopleBand3Photo() {
  return <PhotoLayer name="people3" src={COMMUTER_TRAIN} />;
}

/* 4. LARCH — the hall's two edge columns, split into halves that push apart */
export function LarchLeftPhoto() {
  return <PhotoLayer name="larchL" src={STATION_HALL} className="dive-half-l" />;
}

export function LarchRightPhoto() {
  return <PhotoLayer name="larchR" src={STATION_HALL} className="dive-half-r" />;
}

/* 5. PAV — the lit platform canopy */
export function PavPhoto() {
  return <PhotoLayer name="pav" src={STATION_HALL} />;
}

/* 6. MID — the train body, mid depth */
export function MidLeftPhoto() {
  return <PhotoLayer name="midL" src={COMMUTER_TRAIN} className="dive-half-l" />;
}

export function MidRightPhoto() {
  return <PhotoLayer name="midR" src={COMMUTER_TRAIN} className="dive-half-r" />;
}

/* 7. NEAR — the carriage closest to the camera */
export function NearLeftPhoto() {
  return <PhotoLayer name="nearL" src={COMMUTER_TRAIN} className="dive-half-l" />;
}

export function NearRightPhoto() {
  return <PhotoLayer name="nearR" src={COMMUTER_TRAIN} className="dive-half-r" />;
}

/* 8. CAVE — the interior seen through the portal */
export function CavePhoto() {
  return (
    <div className="dive-cave" data-dive="cave">
      <div className="dive-cave-in" data-dive="caveIn">
        <PhotoLayer src={STATION_HALL} />
      </div>
      <PhotoLayer src={STATION_HALL} />
    </div>
  );
}

/* 9. ARCH — the portal that rises, then zooms into the tunnel mouth */
export function ArchPhoto() {
  return <PhotoLayer name="arch" src={STATION_HALL} />;
}

/* 10. FLAGS — the hanging pennants in front of the tunnel */
export function FlagsPhoto() {
  return <PhotoLayer name="flags" src={STATION_HALL} />;
}

/* The complete scene, in the exact stacking order the engine expects. */
export function PhotoScene() {
  return (
    <>
      <SkyPhoto />
      <SidePhoto />
      <StairsBasePhoto />
      <HallPhoto />
      <StairsBand2Photo />
      <PeopleBand2Photo />
      <StairsBand3Photo />
      <PeopleBand3Photo />
      <LarchLeftPhoto />
      <LarchRightPhoto />
      <PavPhoto />
      <MidLeftPhoto />
      <MidRightPhoto />
      <NearLeftPhoto />
      <NearRightPhoto />
      <CavePhoto />
      <ArchPhoto />
      <FlagsPhoto />
    </>
  );
}
