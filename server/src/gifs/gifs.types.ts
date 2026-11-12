export type GifResult = {
  id: string;
  url: string;
  preview: string;
  width: number;
  height: number;
};

export type GiphyGif = {
  id?: string;
  images?: Record<string, { url?: string; width?: string; height?: string }>;
};
