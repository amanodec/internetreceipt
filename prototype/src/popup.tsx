import { createRoot } from "react-dom/client";
import { day } from "./fixtures";
import { Popup } from "./ui";
document.documentElement.classList.add("popup-document");
createRoot(document.getElementById("root")!).render(<Popup period={day} />);
