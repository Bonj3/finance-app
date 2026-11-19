import { Composition, Folder } from "remotion";
import { AscentAd } from "./AscentAd";
import { BrandScene } from "./BrandScene";
import { CtaScene } from "./CtaScene";
import { DiagnosisScene } from "./DiagnosisScene";
import { HookScene } from "./HookScene";
import { MissionScene } from "./MissionScene";
import { TrackScene } from "./TrackScene";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="AscentAd-Scenes">
        <Composition id="Hook" component={HookScene} width={1080} height={1920} fps={30} durationInFrames={135} />
        <Composition id="Merek" component={BrandScene} width={1080} height={1920} fps={30} durationInFrames={150} />
        <Composition id="Catat" component={TrackScene} width={1080} height={1920} fps={30} durationInFrames={195} />
        <Composition id="Diagnosis" component={DiagnosisScene} width={1080} height={1920} fps={30} durationInFrames={180} />
        <Composition id="Misi" component={MissionScene} width={1080} height={1920} fps={30} durationInFrames={180} />
        <Composition id="Ajakan" component={CtaScene} width={1080} height={1920} fps={30} durationInFrames={135} />
      </Folder>
      <Composition
        id="AscentAd"
        component={AscentAd}
        width={1080}
        height={1920}
        fps={30}
        durationInFrames={900}
      />
    </>
  );
};
