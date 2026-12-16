import * as avataaars from '@dicebear/avataaars';
import { createAvatar, type Options } from '@dicebear/core';
import { Inject, Injectable } from '@nestjs/common';
import {
  IMAGE_STORAGE,
  type ImageStorageProvider,
} from './media-storage.interface';

const BACKGROUND_COLORS = [
  'b6e3f4',
  'c0aede',
  'd1d4f9',
  'ffd5dc',
  'ffdfbf',
  'd1f4e0',
  'e2d4f9',
  'fed1d6',
];

type AvatarOptions = Partial<avataaars.Options & Options>;

const BY_GENDER: Record<string, AvatarOptions> = {
  MALE: {
    top: [
      'shortCurly',
      'shortFlat',
      'shortRound',
      'shortWaved',
      'theCaesar',
      'theCaesarAndSidePart',
      'shavedSides',
      'sides',
      'dreads01',
      'dreads02',
      'frizzle',
      'shaggy',
      'shaggyMullet',
    ],
    facialHair: [
      'beardLight',
      'beardMedium',
      'beardMajestic',
      'moustacheFancy',
      'moustacheMagnum',
    ],
    facialHairProbability: 35,
  },
  FEMALE: {
    top: [
      'longButNotTooLong',
      'straight01',
      'straight02',
      'straightAndStrand',
      'curvy',
      'curly',
      'bob',
      'bun',
      'miaWallace',
      'fro',
      'froBand',
      'dreads',
      'bigHair',
    ],
    facialHairProbability: 0,
  },
};

@Injectable()
export class AvatarService {
  constructor(
    @Inject(IMAGE_STORAGE)
    private readonly images: ImageStorageProvider,
  ) {}

  async generateDefault(
    seedName: string,
    identifier?: string,
    gender?: string,
  ): Promise<string> {
    const svg = createAvatar(avataaars, {
      seed: seedName || identifier || 'Member',
      backgroundColor: BACKGROUND_COLORS,
      ...BY_GENDER[gender?.toUpperCase() ?? ''],
    }).toString();
    const safeName = (identifier || seedName || 'avatar')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-');
    const stored = await this.images.upload({
      content: Buffer.from(svg, 'utf8'),
      filename: `${safeName}.svg`,
      mimeType: 'image/svg+xml',
      folder: 'avatars',
    });
    return stored.url;
  }
}
