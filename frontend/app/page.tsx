import { HomePage } from "@/components/pages";
import { fetchSiteContent } from "@/lib/site-content-server";

/* Homepage: banners and section order come from the admin panel, fetched here
   on the server so visitors never see the old content flash first. */
export default async function Page() {
  const siteContent = await fetchSiteContent();
  return <HomePage siteContent={siteContent} />;
}
