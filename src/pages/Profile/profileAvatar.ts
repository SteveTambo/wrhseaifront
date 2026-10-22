const AVATAR_GRADIENTS = [
  ["#ff8a65", "#e64a19"],
  ["#7c4dff", "#5e35b1"],
  ["#26c6da", "#00838f"],
  ["#66bb6a", "#2e7d32"],
  ["#ffca28", "#f57c00"],
  ["#ec407a", "#ad1457"],
  ["#42a5f5", "#1565c0"],
];

export const getAvatarGradient = (seed = ""): string => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  const [from, to] = AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
  return `linear-gradient(135deg, ${from}, ${to})`;
};

export const getInitials = (name = ""): string => {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(/[\s._-]+/).filter(Boolean);
  const initials =
    parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : trimmed.slice(0, 2);
  return initials.toUpperCase();
};
