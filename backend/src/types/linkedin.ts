/** Respostas da API do LinkedIn usadas pelo linkedinClient. */

export type LinkedInTokenResponse = {
  access_token: string;
  expires_in: number;
  scope?: string;
};

export type LinkedInUserInfo = {
  sub: string;
};

export type LinkedInImageUploadResponse = {
  value: {
    uploadUrl: string;
    image: string;
    uploadUrlExpiresAt?: number;
  };
};

export type LinkedInUploadInstruction = {
  uploadUrl: string;
  firstByte: number;
  lastByte: number;
};

export type LinkedInVideoUploadResponse = {
  value: {
    video: string;
    uploadToken: string;
    uploadInstructions: LinkedInUploadInstruction[];
    uploadUrlsExpireAt?: number;
  };
};

export type LinkedInVisibility = 'PUBLIC' | 'CONNECTIONS';

/** Corpo de POST /rest/posts para um membro (perfil pessoal). */
export type LinkedInPostBody = {
  author: string;
  commentary: string;
  visibility: LinkedInVisibility;
  distribution: {
    feedDistribution: 'MAIN_FEED';
    targetEntities: [];
    thirdPartyDistributionChannels: [];
  };
  content?: { media: { id: string } };
  lifecycleState: 'PUBLISHED';
  isReshareDisabledByAuthor: boolean;
};
