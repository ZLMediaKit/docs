const headings = ["h1", "h2", "h3", "h4", "h5", "h6"];

/** The slug rules VuePress used, so existing links to a section keep working. */
const slugify = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036F]/g, "")
    .replace(/[\u0000-\u001F]/g, "")
    .replace(/[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/^(\d)/, "_$1")
    .toLowerCase();

export const headingIds = () => {
  const used = new Set<string>();

  return {
    name: "vuepress-heading-ids",
    element: {
      filter: headings,
      visit(node: any, ctx: any) {
        const slug = slugify(ctx.textContent(node));
        let id = slug;
        for (let i = 1; used.has(id); i++) id = `${slug}-${i}`;
        used.add(id);
        ctx.setProperty(node, "id", id);
      },
    },
  };
};
