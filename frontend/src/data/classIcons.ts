const icons = import.meta.glob<string>("../assets/catalog/user/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});

export const classIcon = (id: string) =>
  icons[`../assets/catalog/user/${id}.png`];
