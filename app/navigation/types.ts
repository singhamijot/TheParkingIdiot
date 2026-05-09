export type CarRow = Record<string, unknown>;

export type OffenceOption = {
  id: string;
  emoji: string;
  label: string;
};

export type RootStackParamList = {
  Splash: undefined;
  AuthScreen: undefined;
  CarReg: undefined;
  DashboardScreen: undefined;
  WallOfShameScreen: undefined;
  InboxScreen: undefined;
  ProfileScreen: undefined;
  EnterPlateScreen: undefined;
  VerifyScreen: {
    targetPlate: string;
    targetCar?: CarRow;
    isGhost?: boolean;
  };
  OffenceScreen: {
    targetCar?: CarRow;
    targetPlate?: string;
    isGhost?: boolean;
    isHoneypot?: boolean;
  };
  SendMessageScreen: {
    offence: OffenceOption;
    targetCar?: CarRow;
    targetPlate?: string;
    isGhost?: boolean;
    isHoneypot?: boolean;
  };
  SuccessScreen: {
    isGhost?: boolean;
    isHoneypot?: boolean;
    reportId?: string;
  };
};
