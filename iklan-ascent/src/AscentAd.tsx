import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { BrandScene } from "./BrandScene";
import { CtaScene } from "./CtaScene";
import { DiagnosisScene } from "./DiagnosisScene";
import { HookScene } from "./HookScene";
import { MissionScene } from "./MissionScene";
import { TrackScene } from "./TrackScene";

// Total: 135 + 150 + 195 + 180 + 180 + 135 = 975, dikurangi 5 transisi x 15 = 900 frame (30 detik).
export const AscentAd: React.FC = () => (
  <TransitionSeries>
    <TransitionSeries.Sequence name="Hook" durationInFrames={135}>
      <HookScene />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition
      presentation={slide({ direction: "from-bottom" })}
      timing={linearTiming({ durationInFrames: 15 })}
    />
    <TransitionSeries.Sequence name="Merek" durationInFrames={150}>
      <BrandScene />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition
      presentation={fade()}
      timing={linearTiming({ durationInFrames: 15 })}
    />
    <TransitionSeries.Sequence name="Catat" durationInFrames={195}>
      <TrackScene />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition
      presentation={slide({ direction: "from-right" })}
      timing={linearTiming({ durationInFrames: 15 })}
    />
    <TransitionSeries.Sequence name="Diagnosis" durationInFrames={180}>
      <DiagnosisScene />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition
      presentation={slide({ direction: "from-right" })}
      timing={linearTiming({ durationInFrames: 15 })}
    />
    <TransitionSeries.Sequence name="Misi" durationInFrames={180}>
      <MissionScene />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition
      presentation={fade()}
      timing={linearTiming({ durationInFrames: 15 })}
    />
    <TransitionSeries.Sequence name="Ajakan" durationInFrames={135}>
      <CtaScene />
    </TransitionSeries.Sequence>
  </TransitionSeries>
);
