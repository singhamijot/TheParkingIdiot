import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  NavigationIndependentTree,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useColorScheme } from "@/hooks/use-color-scheme";
import { useRegisterPushToken } from "@/hooks/useRegisterPushToken";
import type { RootStackParamList } from "./navigation/types";
import AuthScreen from "./screens/AuthScreen";
import CarRegScreen from "./screens/CarRegScreen";
import DashboardScreen from "./screens/DashboardScreen";
import EnterPlateScreen from "./screens/EnterPlateScreen";
import InboxScreen from "./screens/InboxScreen";
import OffenceScreen from "./screens/OffenceScreen";
import ProfileScreen from "./screens/ProfileScreen";
import SendMessageScreen from "./screens/SendMessageScreen";
import SplashScreen from "./screens/SplashScreen";
import SuccessScreen from "./screens/SuccessScreen";
import VerifyScreen from "./screens/VerifyScreen";
import WallOfShameScreen from "./screens/WallOfShameScreen";

const Stack = createNativeStackNavigator<RootStackParamList>();

const hiddenHeader = { headerShown: false as const };

export default function RootLayout() {
  useRegisterPushToken();
  const colorScheme = useColorScheme();
  const theme = colorScheme === "dark" ? DarkTheme : DefaultTheme;

  return (
    <SafeAreaProvider>
      <NavigationIndependentTree>
        <NavigationContainer theme={theme}>
          <Stack.Navigator
            initialRouteName="Splash"
            screenOptions={hiddenHeader}
          >
            <Stack.Screen
              name="Splash"
              component={SplashScreen}
              options={hiddenHeader}
            />
            <Stack.Screen
              name="AuthScreen"
              component={AuthScreen}
              options={hiddenHeader}
            />
            <Stack.Screen
              name="CarReg"
              component={CarRegScreen}
              options={hiddenHeader}
            />
            <Stack.Screen
              name="DashboardScreen"
              component={DashboardScreen}
              options={hiddenHeader}
            />
            <Stack.Screen
              name="WallOfShameScreen"
              component={WallOfShameScreen}
              options={hiddenHeader}
            />
            <Stack.Screen
              name="InboxScreen"
              component={InboxScreen}
              options={hiddenHeader}
            />
            <Stack.Screen
              name="ProfileScreen"
              component={ProfileScreen}
              options={hiddenHeader}
            />
            <Stack.Screen
              name="EnterPlateScreen"
              component={EnterPlateScreen}
              options={hiddenHeader}
            />
            <Stack.Screen
              name="VerifyScreen"
              component={VerifyScreen}
              options={hiddenHeader}
            />
            <Stack.Screen
              name="OffenceScreen"
              component={OffenceScreen}
              options={hiddenHeader}
            />
            <Stack.Screen
              name="SendMessageScreen"
              component={SendMessageScreen}
              options={hiddenHeader}
            />
            <Stack.Screen
              name="SuccessScreen"
              component={SuccessScreen}
              options={hiddenHeader}
            />
          </Stack.Navigator>
          <StatusBar style="auto" />
        </NavigationContainer>
      </NavigationIndependentTree>
    </SafeAreaProvider>
  );
}
