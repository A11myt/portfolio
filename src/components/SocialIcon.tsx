import {
  faGithub,
  faInstagram,
  faLinkedin,
  faMastodon,
  faXTwitter,
  faXing,
} from "@fortawesome/free-brands-svg-icons";
import { faGlobe } from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { SocialPlatform } from "@/src/types/Types";

const ICONS: Record<SocialPlatform, IconDefinition> = {
  github: faGithub,
  linkedin: faLinkedin,
  instagram: faInstagram,
  xing: faXing,
  x: faXTwitter,
  mastodon: faMastodon,
  website: faGlobe,
};

export default function SocialIcon({
  platform,
  className,
}: {
  platform: SocialPlatform;
  className?: string;
}) {
  return <FontAwesomeIcon icon={ICONS[platform]} className={className} />;
}
