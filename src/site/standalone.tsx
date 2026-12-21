import { createRoot } from "react-dom/client";
import { Site } from "./Site";
const data = (window as any).__ORBITA__;
if (data) {
  const page =
    data.project.pages.find((p: any) => p.id === data.pageId) ||
    data.project.pages[0];
  createRoot(document.getElementById("root")!).render(
    <Site project={data.project} page={page} exported base="" />,
  );
}
