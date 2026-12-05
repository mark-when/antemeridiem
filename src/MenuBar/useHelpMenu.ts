import { computed, watch, watchEffect } from "vue";
import MenuButton from "./MenuButton.vue";
import LinkButton from "./LinkButton.vue";
import { blogIcon, feedbackIcon, githubIcon, helpIcon } from "./fileMenuIcons";
import { useFetch } from "@vueuse/core";
import { DateTime } from "luxon";

const labelButtonSmall = (title: string) => ({
  is: MenuButton,
  text: title,
  disabled: true,
  small: true,
  click: () => {},
});

interface BlogPost {
  title: string | undefined;
  link: string | undefined;
  dateTime: DateTime | undefined;
}

export const useHelpMenu = () => {
  const { data } = useFetch<string>("https://blog.markwhen.com/feed.rss");
  const recentBlogItems = computed(() => {
    if (!data.value) {
      return [];
    }
    const parsed = new window.DOMParser().parseFromString(
      data.value,
      "text/xml"
    );
    const items = parsed.querySelectorAll("item");
    let recent: BlogPost[] = [];
    items.forEach((item) => {
      recent.push({
        title: item.querySelector("title")?.textContent!,
        link: item.querySelector("link")?.textContent!,
        dateTime: DateTime.fromJSDate(
          new Date(item.querySelector("pubDate")?.textContent!)
        ),
      });
    });
    recent = recent.slice(0, 3);

    return recent.map((item) => ({
      is: LinkButton,
      text: item.title,
      link: item.link,
      subtext: item.dateTime?.toLocaleString(DateTime.DATE_MED),
      icon: blogIcon,
    }));
  });

  return computed(() => ({
    text: "Help",
    menu: [
      labelButtonSmall("rob@markwhen.com"),
      {
        is: LinkButton,
        text: "Feedback",
        link: "https://github.com/kochrt/markwhen/issues/new",
        icon: feedbackIcon,
      },
      {
        is: LinkButton,
        text: "Documentation",
        icon: helpIcon,
        link: "https://docs.markwhen.com",
      },

      {
        is: LinkButton,
        text: "Github",
        icon: githubIcon,
        link: "https://github.com/kochrt/markwhen",
      },
      { is: "separator" },
      labelButtonSmall("Blog"),
      ...recentBlogItems.value,
      {
        is: LinkButton,
        text: "More",
        link: "https://blog.markwhen.com",
      },
    ],
  }));
};
