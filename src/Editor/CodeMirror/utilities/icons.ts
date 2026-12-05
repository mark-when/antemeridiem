export const rightCaret = () => {
  let div = document.createElement("div");
  div.className =
    "h-full flex items-center content-center cursor-pointer foldButton foldButtonRight";
  div.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="sm:h-4 sm:w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clip-rule="evenodd" /></svg>`;
  return div;
};

export const downCaret = () => {
  let div = document.createElement("div");
  div.className =
    "h-full flex items-center content-center cursor-pointer foldButton foldButtonDown";
  div.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="sm:h-4 sm:w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd" /></svg>`;
  return div;
};
