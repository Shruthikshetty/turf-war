import type { ImageSourcePropType } from "react-native";

import cubePlayerModel from "../../assets/models/cube-player.glb";
import cubeChickenModel from "../../assets/models/cube-chicken.glb";
import cubeCatModel from "../../assets/models/cube-cat.glb";
import cubeCowModel from "../../assets/models/cube-cow.glb";
import cubeDuckModel from "../../assets/models/cube-duck.glb";
import cubeMushroomModel from "../../assets/models/cube-mushroom.glb";
import cubeOctopusModel from "../../assets/models/cube-octopus.glb";
import cubePandaModel from "../../assets/models/cube-panda.glb";
import cubePenguinModel from "../../assets/models/cube-penguin.glb";
import cubeSharkModel from "../../assets/models/cube-shark.glb";
import cubeSlimeModel from "../../assets/models/cube-slime.glb";
import cubeCyberModel from "../../assets/models/cube-cyber.glb";
import cubeSalmonNigiriModel from "../../assets/models/cube-salmon-nigiri.glb";

import cubeChickenTexture from "../../assets/textures/cube-chicken.jpg";
import cubeCatTexture from "../../assets/textures/cube-cat.jpg";
import cubeCowTexture from "../../assets/textures/cube-cow.jpg";
import cubeDuckTexture from "../../assets/textures/cube-duck.jpg";
import cubeMushroomTexture from "../../assets/textures/cube-mushroom.jpg";
import cubeOctopusTexture from "../../assets/textures/cube-octopus.jpg";
import cubePandaTexture from "../../assets/textures/cube-panda.jpg";
import cubePenguinTexture from "../../assets/textures/cube-penguin.jpg";
import cubeSharkTexture from "../../assets/textures/cube-shark.jpg";
import cubeSlimeTexture from "../../assets/textures/cube-slime.jpg";
import cubeCyberTexture from "../../assets/textures/cube-cyber.jpg";
import cubeSalmonNigiriTexture from "../../assets/textures/cube-salmon-nigiri.jpg";

export type CharacterId =
  | "cube-player"
  | "cube-cat"
  | "cube-chicken"
  | "cube-cow"
  | "cube-duck"
  | "cube-mushroom"
  | "cube-octopus"
  | "cube-panda"
  | "cube-penguin"
  | "cube-shark"
  | "cube-slime"
  | "cube-cyber"
  | "cube-salmon-nigiri";

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  accentColor: string;
  price: number;
  modelAsset: number;
  textureAsset?: number;
  previewImage?: ImageSourcePropType;
}

export const CHARACTERS: readonly CharacterDefinition[] = [
  {
    id: "cube-player",
    name: "Classic",
    accentColor: "#38BDF8",
    price: 0,
    modelAsset: cubePlayerModel,
    previewImage: require("../../assets/images/cube-player.png"),
  },
  {
    id: "cube-cat",
    name: "Cat",
    accentColor: "#F59E0B",
    price: 100,
    modelAsset: cubeCatModel,
    textureAsset: cubeCatTexture,
    previewImage: require("../../assets/images/cube-cat.jpg"),
  },
  {
    id: "cube-chicken",
    name: "Chicken",
    accentColor: "#F43F5E",
    price: 100,
    modelAsset: cubeChickenModel,
    textureAsset: cubeChickenTexture,
    previewImage: require("../../assets/images/cube-chicken.png"),
  },
  {
    id: "cube-cow",
    name: "Cow",
    accentColor: "#E2E8F0",
    price: 150,
    modelAsset: cubeCowModel,
    textureAsset: cubeCowTexture,
    previewImage: require("../../assets/images/cube-cow.jpg"),
  },
  {
    id: "cube-duck",
    name: "Duck",
    accentColor: "#FACC15",
    price: 150,
    modelAsset: cubeDuckModel,
    textureAsset: cubeDuckTexture,
    previewImage: require("../../assets/images/cube-duck.jpg"),
  },
  {
    id: "cube-mushroom",
    name: "Shroom",
    accentColor: "#EF4444",
    price: 250,
    modelAsset: cubeMushroomModel,
    textureAsset: cubeMushroomTexture,
    previewImage: require("../../assets/images/cube-mushroom.jpg"),
  },
  {
    id: "cube-octopus",
    name: "Octopus",
    accentColor: "#A855F7",
    price: 350,
    modelAsset: cubeOctopusModel,
    textureAsset: cubeOctopusTexture,
    previewImage: require("../../assets/images/cube-octopus.jpg"),
  },
  {
    id: "cube-panda",
    name: "Panda",
    accentColor: "#94A3B8",
    price: 400,
    modelAsset: cubePandaModel,
    textureAsset: cubePandaTexture,
    previewImage: require("../../assets/images/cube-panda.png"),
  },
  {
    id: "cube-penguin",
    name: "Penguin",
    accentColor: "#0EA5E9",
    price: 300,
    modelAsset: cubePenguinModel,
    textureAsset: cubePenguinTexture,
    previewImage: require("../../assets/images/cube-penguin.jpg"),
  },
  {
    id: "cube-shark",
    name: "Shark",
    accentColor: "#06B6D4",
    price: 600,
    modelAsset: cubeSharkModel,
    textureAsset: cubeSharkTexture,
    previewImage: require("../../assets/images/cube-shark.jpg"),
  },
  {
    id: "cube-slime",
    name: "Slime",
    accentColor: "#22C55E",
    price: 200,
    modelAsset: cubeSlimeModel,
    textureAsset: cubeSlimeTexture,
    previewImage: require("../../assets/images/cube-slime.jpg"),
  },
  {
    id: "cube-cyber",
    name: "Cyber",
    accentColor: "#6366F1",
    price: 750,
    modelAsset: cubeCyberModel,
    textureAsset: cubeCyberTexture,
    previewImage: require("../../assets/images/cube-cyber.jpg"),
  },
  {
    id: "cube-salmon-nigiri",
    name: "Nigiri",
    accentColor: "#FB923C",
    price: 500,
    modelAsset: cubeSalmonNigiriModel,
    textureAsset: cubeSalmonNigiriTexture,
    previewImage: require("../../assets/images/cube-salmon-nigiri.jpg"),
  },
];

export const DEFAULT_CHARACTER_ID: CharacterId = "cube-player";

export function getCharacterById(id: CharacterId): CharacterDefinition {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}
