import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { Layout } from "./ui/Layout.tsx";
import { Home } from "./routes/Home.tsx";
import { Review } from "./routes/Review.tsx";
import { ReviewSession } from "./routes/ReviewSession.tsx";
import { Library } from "./routes/Library.tsx";
import { WordDetail } from "./routes/WordDetail.tsx";
import { Video } from "./routes/Video.tsx";
import { VideoPlayer } from "./routes/VideoPlayer.tsx";
import { Feed } from "./routes/Feed.tsx";
import { Stories } from "./routes/Stories.tsx";
import { StoryReader } from "./routes/StoryReader.tsx";
import { StorySummary } from "./routes/StorySummary.tsx";
import { WordList } from "./routes/WordList.tsx";
import { Settings } from "./routes/Settings.tsx";
import { WriteProvider } from "./data/WriteProvider.tsx";
import { SpeechToast } from "./speech/SpeechToast.tsx";

export function App() {
  return (
    <WriteProvider>
      <SpeechToast />
      <HashRouter>
        <Routes>
          {/* Standalone routes render without the shared nav bar. */}
          <Route path="/words/:bucket" element={<WordList />} />
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/review" element={<Review />} />
            <Route path="/review/session" element={<ReviewSession />} />
            <Route path="/library" element={<Library />} />
            <Route path="/word/:id" element={<WordDetail />} />
            <Route path="/video" element={<Video />} />
            <Route path="/video/:id" element={<VideoPlayer />} />
            <Route path="/feed" element={<Feed />} />
            <Route path="/stories" element={<Stories />} />
            <Route path="/stories/:id" element={<StoryReader />} />
            <Route path="/stories/:id/summary" element={<StorySummary />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </WriteProvider>
  );
}
