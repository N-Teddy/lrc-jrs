import {
  adventurer,
  avataaars,
  bottts,
  funEmoji,
  lorelei,
  openPeeps,
  personas,
} from '@dicebear/collection';
import { createAvatar } from '@dicebear/core';
import { Inject, Injectable } from '@nestjs/common';
import { AppConfigService } from '../../core/config/config.service';
import {
  IMAGE_STORAGE,
  type ImageStorageProvider,
} from './media-storage.interface';

const AVATAR_STYLES: Record<string, any> = {
  avataaars,
  lorelei,
  adventurer,
  openpeeps: openPeeps,
  personas,
  bottts,
  funemoji: funEmoji,
};

@Injectable()
export class AvatarService {
  constructor(
    private readonly config: AppConfigService,
    @Inject(IMAGE_STORAGE)
    private readonly images: ImageStorageProvider,
  ) {}

  async generateDefault(
    seedName: string,
    identifier?: string,
    gender?: string,
  ): Promise<string> {
    const styleKey = this.config.media.avatarStyle.toLowerCase();
    const options = this.options(seedName, identifier, gender, styleKey);
    const svg = createAvatar(
      AVATAR_STYLES[styleKey] ?? avataaars,
      options,
    ).toString();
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

  private options(
    seedName: string,
    identifier: string | undefined,
    gender: string | undefined,
    styleKey: string,
  ): Record<string, any> {
    const normalizedGender = gender?.toUpperCase();
    const isMale = normalizedGender === 'MALE';
    const isFemale = normalizedGender === 'FEMALE';
    const options: Record<string, any> = {
      seed: seedName || identifier || 'Member',
      backgroundColor: [
        'b6e3f4',
        'c0aede',
        'd1d4f9',
        'ffd5dc',
        'ffdfbf',
        'd1f4e0',
        'e2d4f9',
        'fed1d6',
      ],
    };

    if (styleKey === 'avataaars') {
      if (isMale) {
        options.top = [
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
        ];
        options.facialHair = [
          'beardLight',
          'beardMedium',
          'beardMajestic',
          'moustacheFancy',
          'moustacheMagnum',
        ];
        options.facialHairProbability = 35;
      } else if (isFemale) {
        options.top = [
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
        ];
        options.facialHairProbability = 0;
      }
    } else if (styleKey === 'lorelei') {
      if (isMale) {
        options.beardProbability = 35;
        options.hairAccessoriesProbability = 0;
        options.earringsProbability = 5;
      } else if (isFemale) {
        options.beardProbability = 0;
        options.hairAccessoriesProbability = 40;
        options.earringsProbability = 60;
      }
    } else if (styleKey === 'personas') {
      options.facialHairProbability = isMale ? 35 : 0;
    }
    return options;
  }
}
