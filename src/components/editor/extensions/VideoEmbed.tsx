import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { NodeViewWrapper } from "@tiptap/react";

// Video component to render the embed
const VideoComponent = ({ node }: { node: any }) => {
  const { src, width, height, platform } = node.attrs;

  return (
    <NodeViewWrapper className="video-embed">
      <div
        className="relative"
        style={{ width: width || "100%", paddingBottom: "56.25%" }}
      >
        <iframe
          src={src}
          width={width || "560"}
          height={height || "315"}
          className="absolute top-0 left-0 w-full h-full border-0"
          title={`${platform || "Video"} player`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        ></iframe>
      </div>
    </NodeViewWrapper>
  );
};

// Extract video embed URL from various video URL formats
export const getVideoEmbedUrl = (
  url: string
): { embedUrl: string; platform: string } | null => {
  // YouTube - convert watch URLs to embed URLs
  const youtubeRegExp =
    /^(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const youtubeMatch = url.match(youtubeRegExp);
  if (youtubeMatch) {
    return {
      embedUrl: `https://www.youtube.com/embed/${youtubeMatch[1]}`,
      platform: "YouTube",
    };
  }

  // Vimeo - convert to embed URL
  const vimeoRegExp = /^(?:https?:\/\/)?(?:www\.)?(?:vimeo\.com\/)(\d+)/;
  const vimeoMatch = url.match(vimeoRegExp);
  if (vimeoMatch) {
    return {
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      platform: "Vimeo",
    };
  }

  // For all other URLs, use as-is (assuming they are already embed URLs or can be embedded directly)
  return {
    embedUrl: url,
    platform: "Custom",
  };
};

// The actual Tiptap extension
const VideoEmbed = Node.create({
  name: "videoEmbed",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      src: {
        default: null,
      },
      width: {
        default: "100%",
      },
      height: {
        default: "315",
      },
      platform: {
        default: null,
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-video-embed]",
        getAttrs: (element) => {
          if (typeof element === "string") return {};
          const div = element as HTMLElement;
          const iframe = div.querySelector("iframe");
          return {
            src: iframe?.getAttribute("src"),
            width: iframe?.getAttribute("width"),
            height: iframe?.getAttribute("height"),
            platform: div.getAttribute("data-platform"),
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      { "data-video-embed": "", "data-platform": HTMLAttributes.platform },
      ["iframe", HTMLAttributes],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(VideoComponent);
  },
});

export default VideoEmbed;
