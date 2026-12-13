export type RootStackParams = {
  Tabs: undefined;
  Round: { roundId: number };
  RoundReview: { roundId: number };
  Session: { dayIndex: number };
  Drill: { drillId: string };
  Profile: undefined;
  RangeSession: { sessionId: number };
  AddCourse: { courseId?: string } | undefined;
  GymLibrary: undefined;
};
export type TabParams = {
  Home: undefined;
  Play: undefined;
  Training: undefined;
  MyGame: undefined;
};
