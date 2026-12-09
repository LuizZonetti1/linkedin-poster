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

/**
 * Uma imagem ou um vídeo vão em `media`; de 2 a 20 imagens, em `multiImage`,
 * na ordem em que aparecem no post.
 */
export type LinkedInPostContent =
  | { media: { id: string } }
  | { multiImage: { images: { id: string }[] } };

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
  content?: LinkedInPostContent;
  lifecycleState: 'PUBLISHED';
  isReshareDisabledByAuthor: boolean;
};
