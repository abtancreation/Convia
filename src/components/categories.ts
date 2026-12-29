import { BagHappy, Bitcoin, Briefcase, ColorSwatch, Cpu, Health, Microphone2, Monitor, Reserve, Speaker, Teacher, Weight } from "iconsax-reactjs";

/** The category cards. `value` is what an event is tagged with. */
export const categories = [
  { label: "Business", value: "Business", Icon: Briefcase, color: "#feebca" },
  { label: "Music", value: "Music", Icon: Speaker, color: "#ff93f0" },
  { label: "Technology", value: "Technology", Icon: Monitor, color: "#aeec01" },
  { label: "Sports", value: "Sports", Icon: Weight, color: "#ffcf01" },
  { label: "Arts", value: "Arts & Culture", Icon: ColorSwatch, color: "#ff6f00" },
  { label: "Education", value: "Education", Icon: Teacher, color: "#02ba5a" },
  { label: "Lifestyle", value: "Lifestyle", Icon: BagHappy, color: "#9267f4" },
  { label: "AI", value: "AI", Icon: Cpu, color: "#feebca" },
  { label: "Wellness", value: "Wellness", Icon: Health, color: "#aeec01" },
  { label: "Crypto", value: "Crypto", Icon: Bitcoin, color: "#ffcf01" },
  { label: "Concerts", value: "Concerts", Icon: Microphone2, color: "#ffcf01" },
  { label: "Food & Drink", value: "Food & Drink", Icon: Reserve, color: "#ff6f00" },
];

/** The filter tabs on Explore Events, in the order the design shows them. */
export const categoryTabs = ["Music", "Business", "Technology", "Arts & Culture", "Sports", "Education", "Lifestyle", "Community", "Food & Drink"];

export const cities = ["Lagos", "Ibadan", "Abuja", "Port-Harcourt", "Online"];
