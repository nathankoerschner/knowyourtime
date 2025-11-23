export type AuthStackParamList = {
  SignUp: undefined;
  Login: undefined;
};

export type AppStackParamList = {
  Home: undefined;
  Entry: undefined;
  CameraEntry: { imageUri?: string; base64Image?: string };
  History: undefined;
  Settings: undefined;
};
