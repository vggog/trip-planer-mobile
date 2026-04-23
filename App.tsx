import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import ChatScreen from './src/screens/ChatScreen';
import CreateTripScreen from './src/screens/CreateTripScreen';
import GuideMyTravelsScreen from './src/screens/GuideMyTravelsScreen';
import GuideTripsScreen from './src/screens/GuideTripsScreen';
import HomeScreen from './src/screens/HomeScreen';
import MyTravelsScreen from './src/screens/MyTravelsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import TripDetailScreen from './src/screens/TripDetailScreen';

const Tab = createBottomTabNavigator();
const HIDDEN_TAB_ROUTES = ['tripDetail', 'guideTrips'] as const;

const ROUTE_NAMES = {
  home: 'Главная',
  create: 'Создать',
  chats: 'Чаты',
  myTravels: 'Мои путешествия',
  guideMyTravels: 'Мои путешествия гида',
  profile: 'Профиль',
  tripDetail: 'tripDetail',
  guideTrips: 'guideTrips',
} as const;

const getTabIconName = (routeName: string, focused: boolean) => {
  if (routeName === ROUTE_NAMES.home) {
    return focused ? 'home' : 'home-outline';
  }

  if (routeName === ROUTE_NAMES.create) {
    return focused ? 'add-circle' : 'add-circle-outline';
  }

  if (routeName === ROUTE_NAMES.chats) {
    return focused ? 'chatbubbles' : 'chatbubbles-outline';
  }

  if (routeName === ROUTE_NAMES.myTravels || routeName === ROUTE_NAMES.guideMyTravels) {
    return focused ? 'map' : 'map-outline';
  }

  if (routeName === ROUTE_NAMES.profile) {
    return focused ? 'person' : 'person-outline';
  }

  return 'ellipse-outline';
};

const getTabLabel = (routeName: string, isAuthorized: boolean) => {
  if (routeName === ROUTE_NAMES.home) {
    return 'Главная';
  }

  if (routeName === ROUTE_NAMES.chats) {
    return 'Сообщения';
  }

  if (routeName === ROUTE_NAMES.myTravels || routeName === ROUTE_NAMES.guideMyTravels) {
    return 'Мои путешествия';
  }

  if (routeName === ROUTE_NAMES.create) {
    return 'Создать';
  }

  if (routeName === ROUTE_NAMES.profile) {
    return isAuthorized ? 'Мой профиль' : 'Войти';
  }

  return routeName;
};

const CustomTabBar = ({ state, descriptors, navigation }: BottomTabBarProps) => {
  const visibleRoutes = state.routes.filter(
    route => !HIDDEN_TAB_ROUTES.includes(route.name as (typeof HIDDEN_TAB_ROUTES)[number]),
  );

  const activeRoute = state.routes[state.index];
  if (activeRoute && HIDDEN_TAB_ROUTES.includes(activeRoute.name as (typeof HIDDEN_TAB_ROUTES)[number])) {
    return null;
  }

  return (
    <View style={styles.tabBar}>
      {visibleRoutes.map(route => {
        const routeIndex = state.routes.findIndex(item => item.key === route.key);
        const isFocused = state.index === routeIndex;
        const descriptor = descriptors[route.key];
        const options = descriptor.options;
        const color = isFocused
          ? (options.tabBarActiveTintColor as string | undefined) || '#385E27'
          : (options.tabBarInactiveTintColor as string | undefined) || 'gray';

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        const onLongPress = () => {
          navigation.emit({
            type: 'tabLongPress',
            target: route.key,
          });
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            onPress={onPress}
            onLongPress={onLongPress}
            style={styles.tabItem}
          >
            <Icon name={getTabIconName(route.name, isFocused)} size={24} color={color} />
            <Text style={[styles.tabLabel, { color }]} numberOfLines={2}>
              {getTabLabel(
                route.name,
                Boolean(
                  options.title && route.name === ROUTE_NAMES.profile ? options.title !== 'Войти' : true,
                ),
              )}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

function Navigation() {
  const { tokens, user, isLoading } = useAuth();
  const isGuide = user?.role === 'ROLE_GUIDE';
  const isTraveler = user?.role === 'ROLE_TRAVELER';
  const isAuthorized = Boolean(tokens);

  if (isLoading) {
    return null;
  }

  return (
    <NavigationContainer>
      <Tab.Navigator
        tabBar={props => <CustomTabBar {...props} />}
        screenOptions={{
          headerShown: true,
          tabBarActiveTintColor: '#385E27',
          tabBarInactiveTintColor: 'gray',
        }}
      >
        <Tab.Screen
          name={ROUTE_NAMES.home}
          component={HomeScreen}
          options={{
            headerShown: false,
          }}
        />

        {isAuthorized ? (
          <Tab.Screen
            name={ROUTE_NAMES.chats}
            component={ChatScreen}
            options={{
              title: 'Сообщения',
              headerShown: false,
            }}
          />
        ) : null}

        {isTraveler ? (
          <Tab.Screen
            name={ROUTE_NAMES.myTravels}
            component={MyTravelsScreen}
            options={{
              title: 'Мои путешествия',
              headerShown: false,
            }}
          />
        ) : null}

        {isGuide ? (
          <Tab.Screen
            name={ROUTE_NAMES.guideMyTravels}
            component={GuideMyTravelsScreen}
            options={{
              title: 'Мои путешествия',
              headerShown: false,
            }}
          />
        ) : null}

        {isGuide ? (
          <Tab.Screen
            name={ROUTE_NAMES.create}
            component={CreateTripScreen}
            options={{
              title: 'Создать',
            }}
          />
        ) : null}

        <Tab.Screen
          name={ROUTE_NAMES.profile}
          component={ProfileScreen}
          options={{
            title: isAuthorized ? 'Мой профиль' : 'Войти',
          }}
        />

        <Tab.Screen
          name={ROUTE_NAMES.tripDetail}
          component={TripDetailScreen}
          options={{
            headerShown: false,
            tabBarButton: () => null,
          }}
        />

        <Tab.Screen
          name={ROUTE_NAMES.guideTrips}
          component={GuideTripsScreen}
          options={{
            headerShown: false,
            tabBarButton: () => null,
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar
        animated
        hidden={false}
        translucent={false}
        backgroundColor="#F4F6F0"
        barStyle="dark-content"
      />
      <AuthProvider>
        <Navigation />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E3E7DD',
    paddingTop: 8,
    paddingBottom: 8,
    minHeight: 76,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    gap: 3,
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 12,
    textAlign: 'center',
    includeFontPadding: false,
  },
});
