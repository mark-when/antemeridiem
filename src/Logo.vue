<template>
  <svg
    height="300"
    width="300"
    stroke="black"
    fill="none"
    stroke-linejoin="round"
    style=""
    stroke-width="3"
    stroke-linecap="butt"
    viewBox="1 1 28 28"
    xmlns="http://www.w3.org/2000/svg"
    xmlns:bx="https://boxy-svg.com"
  >
    <defs>
      <pattern
        id="pattern-1"
        viewBox="0 0 100 100"
        patternUnits="userSpaceOnUse"
        preserveAspectRatio="none"
        width="100"
        height="100"
        bx:pinned="true"
      ></pattern>
      <filter
        id="inner-shadow-filter-1"
        color-interpolation-filters="sRGB"
        x="-50%"
        y="-50%"
        width="200%"
        height="200%"
        bx:preset="inner-shadow 1 0 0.5 1 0.25 #1c1d49"
      >
        <feOffset dx="0" dy="0.5"></feOffset>
        <feGaussianBlur stdDeviation="1"></feGaussianBlur>
        <feComposite operator="out" in="SourceGraphic"></feComposite>
        <feComponentTransfer result="choke">
          <feFuncA type="linear" slope="0.5"></feFuncA>
        </feComponentTransfer>
        <feFlood flood-color="#1c1d49" result="color"></feFlood>
        <feComposite
          operator="in"
          in="color"
          in2="choke"
          result="shadow"
        ></feComposite>
        <feComposite
          operator="over"
          in="shadow"
          in2="SourceGraphic"
        ></feComposite>
      </filter>
    </defs>
    <rect
      width="29.92"
      height="29.922"
      style="
        stroke-width: 1px;
        paint-order: fill;
        fill-rule: nonzero;
        stroke: none;
        fill: rgb(29, 36, 71);
      "
    ></rect>

    <path
      d="M 13.45 5.5 L 13.45 13.2 L 10.45 15.8 L 10.45 5.5 L 13.45 5.5 Z"
      style="
        fill: rgb(0, 0, 0);
        filter: url(#inner-shadow-filter-1);
        stroke: white;
      "
    ></path>
    <path
      d="M 10 22.339 L 21 13.339 L 22.9 15.661 L 11.9 24.661 L 10 22.339 Z"
      style="
        fill: rgb(0, 0, 0);
        filter: url(#inner-shadow-filter-1);
        stroke: white;
      "
    ></path>
  </svg>
</template>
