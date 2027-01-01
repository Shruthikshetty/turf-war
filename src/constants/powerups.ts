import type { ImageSourcePropType } from "react-native";
import type { PowerUpType } from "@/types";
import type { SfxName } from "@/utils";
import speedIcon from "../../assets/images/powerup-speed.png";
import shieldIcon from "../../assets/images/powerup-shield.png";
import freezeIcon from "../../assets/images/powerup-freeze.png";
import doubleIcon from "../../assets/images/powerup-double.png";
import speedModel from "../../assets/models/pickup-speed.glb";
import shieldModel from "../../assets/models/pickup-shield.glb";
import freezeModel from "../../assets/models/pickup-freeze.glb";
import doubleModel from "../../assets/models/pickup-double.glb";

export interface PowerUpDefinition {
  type: PowerUpType;
  label: string;
  shortLabel: string;
  color: string;
  durationSec: number;
  icon: ImageSourcePropType;
  modelAsset: number;
  sfx: SfxName;
}

export const POWERUP_TYPES: readonly PowerUpType[] = [
  "speed",
  "shield",
  "freeze",
  "double",
];

export const POWERUP_DEFINITIONS: Record<PowerUpType, PowerUpDefinition> = {
  speed: {
    type: "speed",
    label: "SPEED BOOST!",
    shortLabel: "SPD",
    color: "#38BDF8",
    durationSec: 6,
    icon: speedIcon,
    modelAsset: speedModel,
    sfx: "speed",
  },
  shield: {
    type: "shield",
    label: "SHIELD ACTIVE!",
    shortLabel: "SHLD",
    color: "#60A5FA",
    durationSec: 6.5,
    icon: shieldIcon,
    modelAsset: shieldModel,
    sfx: "shield",
  },
  freeze: {
    type: "freeze",
    label: "RIVALS FROZEN!",
    shortLabel: "FRZ",
    color: "#7DD3FC",
    durationSec: 4.5,
    icon: freezeIcon,
    modelAsset: freezeModel,
    sfx: "freeze",
  },
  double: {
    type: "double",
    label: "2X CAPTURE!",
    shortLabel: "2X",
    color: "#FACC15",
    durationSec: 7,
    icon: doubleIcon,
    modelAsset: doubleModel,
    sfx: "powerup",
  },
};

export function getPowerUpDef(type: PowerUpType): PowerUpDefinition {
  return POWERUP_DEFINITIONS[type];
}
