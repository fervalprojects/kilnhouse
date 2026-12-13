import { CanvasLayer } from "@/components/canvas/CanvasLayer";
import { ColdBack } from "@/components/cold/ColdBack";
import { ColdFront } from "@/components/cold/ColdFront";
import { COLD_HEIGHT } from "@/lib/cold/progress";
import { Cover } from "@/components/Cover";
import { DeepLayer } from "@/components/DeepLayer";
import { DiveBack } from "@/components/dive/DiveBack";
import { DiveFront } from "@/components/dive/DiveFront";
import { Footer } from "@/components/footer/Footer";
import { HeroBack } from "@/components/hero/HeroBack";
import { HeroFront } from "@/components/hero/HeroFront";
import { Intro } from "@/components/Intro";
import { Pack } from "@/components/pack/Pack";
import { PourBack } from "@/components/pour/PourBack";
import { PourFront } from "@/components/pour/PourFront";
import { RangeBack } from "@/components/range/RangeBack";
import { ReadBack } from "@/components/read/ReadBack";
import { ReadFront } from "@/components/read/ReadFront";
import { ScrollDirector } from "@/components/ScrollDirector";
import { Stage } from "@/components/Stage";
import { StormBack } from "@/components/storm/StormBack";
import { StormFront } from "@/components/storm/StormFront";
import { POUR_HEIGHT } from "@/lib/pour/progress";
import { RANGE_HEIGHT } from "@/lib/range/cards";
import { STORM_HEIGHT } from "@/lib/storm/progress";

export default function Home() {
  return (
    <main>
      <Intro />
      <ScrollDirector />
      <DeepLayer />
      <CanvasLayer />
      <Stage id="hero" height={100} back={<HeroBack />} front={<HeroFront />} />
      <Stage id="dive" height={300} back={<DiveBack />} front={<DiveFront />} />
      <Stage id="read" height={320} back={<ReadBack />} front={<ReadFront />} />
      <Stage id="storm" height={STORM_HEIGHT} back={<StormBack />} front={<StormFront />} />
      <Stage id="cold" height={COLD_HEIGHT} back={<ColdBack />} front={<ColdFront />} />
      <Stage id="pour" height={POUR_HEIGHT} back={<PourBack />} front={<PourFront />} />
      <Stage id="range" height={RANGE_HEIGHT} back={<RangeBack />} />
      <Cover>
        <Pack />
        <Footer />
      </Cover>
    </main>
  );
}
