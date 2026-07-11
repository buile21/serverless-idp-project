import { CognitoUserPool } from "amazon-cognito-identity-js";

const poolData = {
  UserPoolId: "us-east-1_N42U38Zbl",
  ClientId: "6q1ovv7hdjg2r4chg60ve5ff9",
};

export const userPool = new CognitoUserPool(poolData);
