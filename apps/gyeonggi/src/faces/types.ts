export type WatchFaceId = 'apple' | 'te-braun';

export type WatchFaceMeta = {
  id: WatchFaceId;
  name: string;
  shortName: string;
  accent: string;
};

export const WATCH_FACES: WatchFaceMeta[] = [
  {
    id: 'apple',
    name: 'Apple Watch 表盘',
    shortName: 'Watch',
    accent: '#ff453a',
  },
  {
    id: 'te-braun',
    name: 'TE / Braun 工业仪器',
    shortName: 'TE·01',
    accent: '#ff5500',
  },
];
