import { useSyncExternalStore } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSun, faMoon } from "@fortawesome/free-solid-svg-icons";
import { useTheme } from "@/src/context/ThemeContext";

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  // The server always renders the "dark" icon; only swap to the resolved
  // theme after mount so hydration doesn't diff against a client-only value.
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  return (
    <button
      type="button"
      aria-label="Toggle color scheme"
      onClick={toggleTheme}
      className="cursor-pointer"
    >
      <FontAwesomeIcon
        icon={mounted && theme === "light" ? faSun : faMoon}
        className="h-8"
      />
    </button>
  );
}

function noopSubscribe() {
  return () => {};
}
