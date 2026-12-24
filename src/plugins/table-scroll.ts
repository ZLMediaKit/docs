/** Puts every table in a box of its own that scrolls when the table is wide. */
export const tableScroll = () => ({
  name: "table-scroll",
  element: {
    filter: ["table"],
    visit(node: any, ctx: any) {
      ctx.wrapNode(node, {
        type: "element",
        tagName: "div",
        properties: { className: ["table-scroll"] },
        children: [],
      });
    },
  },
});
