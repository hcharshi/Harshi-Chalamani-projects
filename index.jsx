import SubmitQuestion from "./routes/SubmitQuestion";
import ViewSubmittedQuestions from "./routes/ViewSubmittedQuestions";
import AdminTriviaRefresh from "./routes/AdminTriviaRefresh"; 
import React from "react";
import ReactDOM from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  Link,
  Route,
  Outlet
} from "react-router-dom";
import "./CSS/index.css";
import Home from "./routes/Landing"
import Login from "./routes/Login"
import Profile from "./routes/Profile"
import Register from "./routes/Register"
import Participate from "./routes/Participate"
import CreateQuestion from "./routes/CreateQuestion"
import UpdateQuestion from "./routes/UpdateQuestion"
import CreateQuestionManual from "./routes/CreateQuestionManual"
import Leaderboard from "./routes/Leaderboard"
import Quiz from "./routes/Quiz"
import Navbar from "./components/Navbar";
import PendingQuestions from "./components/PendingQuestions"
import App from "./App";

const AppLayout = () => (
    <>
    <Navbar />
    <Outlet />
    </>
);

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      {
        path: "/",
        element: <Home/>,
      },
      {
        path: "SubmitQuestion",
        element: <SubmitQuestion/>,
      },
      {
        path: "ViewSubmittedQuestions",
        element: <ViewSubmittedQuestions/>,
      },
      {
        path: "AdminTriviaRefresh",
        element: <AdminTriviaRefresh/>,
      },
      {
        path: "Login",
        element: <Login/>,
      },
      {
        path: "Register",
        element: <Register/>,
      },
      {
        path: "Profile",
        element: <Profile/>,
      },
      {
        path: "Participate",
        element: <Participate/>,
      },
      {
        path: "CreateQuestion",
        element: <CreateQuestion/>,
      },
      {
        path: "UpdateQuestion",
        element: <UpdateQuestion/>,
      },
      {
        path: "CreateQuestionManual",
        element: <CreateQuestionManual/>,
      },
      {
        path: "Leaderboard",
        element: <Leaderboard/>,
      },
      {
        path: "Quiz",
        element: <Quiz/>,
      },
      {
        path: "PendingQuestions",
        element: <PendingQuestions/>,
      }
    ],
  },
]);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);