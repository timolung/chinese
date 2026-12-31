import {
  createHashRouter,
  createRoutesFromElements,
  Navigate,
  Outlet,
  Route,
  RouterProvider,
} from "react-router-dom";
import { Layout } from "./ui/Layout.tsx";
import { Review } from "./routes/Review.tsx";
import { ReviewSession } from "./routes/ReviewSession.tsx";
import { Games } from "./routes/Games.tsx";
import { TimedGame } from "./routes/TimedGame.tsx";
import { LookalikeSession } from "./routes/LookalikeSession.tsx";
import { Library } from "./routes/Library.tsx";
import { WordDetail } from "./routes/WordDetail.tsx";
import { GrammarLibrary } from "./routes/GrammarLibrary.tsx";
import { SentencePractice } from "./routes/SentencePractice.tsx";
import { SelectAllGame } from "./routes/SelectAllGame.tsx";
import { SentencePracticeSession } from "./routes/SentencePracticeSession.tsx";
import { MixUpSession } from "./routes/MixUpSession.tsx";
import { ReplySession } from "./routes/ReplySession.tsx";
import { PhotoLesson } from "./routes/PhotoLesson.tsx";
import { Lessons } from "./routes/Lessons.tsx";
import { LessonTown } from "./routes/LessonTown.tsx";
import { LessonSession } from "./routes/LessonSession.tsx";
import { JumpTest } from "./routes/JumpTest.tsx";
import { LessonSummary } from "./routes/LessonSummary.tsx";
import { LessonStoryBar } from "./routes/LessonStoryBar.tsx";
import { VideoPlayer } from "./routes/VideoPlayer.tsx";
import { Feed } from "./routes/Feed.tsx";
import { Stories } from "./routes/Stories.tsx";
import { StoryQuestions } from "./routes/StoryQuestions.tsx";
import { StoryReader } from "./routes/StoryReader.tsx";
import { StorySummary } from "./routes/StorySummary.tsx";
import { WordList } from "./routes/WordList.tsx";
import { Profile } from "./routes/Profile.tsx";
import { ProfilePublisher } from "./routes/ProfilePublisher.tsx";
import { UsernameGate } from "./routes/UsernameGate.tsx";
import { Leaderboard } from "./routes/Leaderboard.tsx";
import { LoginGate } from "./login/LoginGate.tsx";
import { SettingsModal } from "./settings/SettingsModal.tsx";
import { StreakBanner } from "./profile/StreakBanner.tsx";
import { SpeechToast } from "./speech/SpeechToast.tsx";
import { LeaveDialog } from "./ui/LeaveDialog.tsx";
import { LearnLayout } from "./ui/LearnLayout.tsx";
import { MediaLayout } from "./ui/MediaLayout.tsx";
import { ScrollToTop } from "./ui/ScrollToTop.tsx";
import { LESSONS_PATH } from "./ui/lessonNavigation.ts";
import { PageFade } from "./tap/PageFade.tsx";

// Around every page.
function Root() {
  return (
    <>
      <ScrollToTop />
      <Outlet />
      <LessonStoryBar />
      <LeaveDialog />
    </>
  );
}

// Not <HashRouter>: only this kind can hold back a navigation (LeaveDialog).
const router = createHashRouter(
  createRoutesFromElements(
    <Route element={<Root />}>
      {/* Standalone routes render without the shared nav bar. */}
      <Route element={<PageFade />}>
        <Route path="/words/:bucket" element={<WordList />} />
      </Route>
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to={LESSONS_PATH} replace />} />
        <Route element={<LearnLayout />}>
          <Route path="/review" element={<Review />} />
          <Route path="/review/sentences" element={<SentencePractice />} />
          <Route path="/review/games" element={<Games />} />
          <Route path="/library" element={<Library />} />
          <Route path="/library/grammar" element={<GrammarLibrary />} />
        </Route>
        <Route element={<MediaLayout />}>
          <Route path="/stories" element={<Stories />} />
          <Route path="/reels" element={<Feed />} />
        </Route>
        <Route element={<PageFade />}>
          <Route path="/review/lessons" element={<LessonTown />} />
          <Route path="/review/lessons/more" element={<Lessons />} />
          <Route path="/review/session" element={<ReviewSession />} />
          <Route
            path="/review/sentences/session"
            element={<SentencePracticeSession />}
          />
          <Route path="/review/sentences/replies/session" element={<ReplySession />} />
          <Route path="/review/lessons/town/:town" element={<Navigate to={LESSONS_PATH} replace />} />
          <Route path="/review/lessons/photo" element={<PhotoLesson />} />
          <Route path="/review/lessons/session" element={<LessonSession />} />
          <Route path="/review/lessons/jump/:lessonId?" element={<JumpTest />} />
          <Route
            path="/review/lessons/summary/:lessonId"
            element={<LessonSummary />}
          />
          <Route path="/review/games/timed" element={<TimedGame />} />
          <Route path="/review/games/lookalikes" element={<LookalikeSession />} />
          <Route path="/review/games/select-all" element={<SelectAllGame />} />
          <Route path="/review/games/mix-ups" element={<MixUpSession />} />
          <Route path="/word/:id" element={<WordDetail />} />
          <Route path="/video" element={<Navigate to="/reels" replace />} />
          <Route path="/video/:id" element={<VideoPlayer />} />
          <Route path="/feed" element={<Navigate to="/reels" replace />} />
          <Route path="/stories/:id" element={<StoryReader />} />
          <Route path="/stories/:id/summary" element={<StorySummary />} />
          <Route path="/stories/:id/questions" element={<StoryQuestions />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
        </Route>
        <Route path="*" element={<Navigate to="/review" replace />} />
      </Route>
    </Route>,
  ),
);

export function App() {
  return (
    <>
      <SpeechToast />
      <RouterProvider router={router} />
      <SettingsModal />
      <StreakBanner />
      <ProfilePublisher />
      <LoginGate />
      <UsernameGate />
    </>
  );
}
