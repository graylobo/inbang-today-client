export interface Streamer {
  id: number;
  name: string;
  nickname?: string;
  platforms?: Array<{
    id: number;
    platformStreamerId?: string;
    platformUsername?: string;
    platformDisplayName?: string;
    platformProfileImage?: string;
    isActive: boolean;
    lastActivityAt?: Date;
    platform: {
      id: number;
      name: string;
      displayName: string;
    };
    crew?: {
      id: number;
      name: string;
    };
    crewRank?: {
      id: number;
      name: string;
      level: number;
    };
  }>;
  // 마이그레이션된 구조: profile, gameProfiles에서 정보 추출
  profile?: {
    gender?: string;
    // ...etc
  };
  gameProfiles?: Array<{
    gameType: string;
    race?: string;
    tier?: string;
    // ...etc
  }>;
  // 기존 호환성을 위한 속성들 (deprecated)
  soopId?: string;
  race?: string;
  tier?: string;
  gender?: string;
  crew?: {
    id: number;
    name: string;
  };
  rank?: {
    id: number;
    name: string;
  };
}

export interface LiveStreamer {
  thumbnail: string;
  viewCount: number;
  profileUrl: string;
  title: string;
  profileImage: string;
}
