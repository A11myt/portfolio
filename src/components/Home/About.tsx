import { aboutParagraphs } from "@/src/lib/profile";

/** The "About" prose, edited in the admin panel (Profile → About). */
export default function About(props: { text: string }) {
  return (
    <div className="flex flex-col gap-4 py-2 lg:py-0">
      {aboutParagraphs(props.text).map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  );
}
