export const randomName = () => {
  const id = () => {
    const possible = "abcdefghijklmnopqrstuvwxyz0123456789";
    return [0, 0, 0, 0]
      .map((i) => possible.charAt(Math.floor(Math.random() * possible.length)))
      .join("");
  };
  const name = `Untitled ${id()}`;
  return name;
};
