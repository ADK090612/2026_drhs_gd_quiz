"use client";
import {useEffect} from "react";
export default function Quiz() {
  useEffect(() => {
    if (document.getElementById("quiz-client")) return;
    const entry = document.createElement("script");
    entry.type = "module";
    entry.src = "/play.js?v=6";
    entry.id = "quiz-client";
    document.body.appendChild(entry);
  }, []);
  return <div id="app"><div className="loading" role="status">퀴즈를 준비하고 있습니다.</div></div>;
}




