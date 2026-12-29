/**
 * Firebase Configuration & Initialization - Ezequiel Service
 */

const firebaseConfig = {
  apiKey: "AIzaSyAGmbP6YEZBaukfJh4h7lqJ8Y8OC8HhyJQ",
  authDomain: "ezequiel-service.firebaseapp.com",
  projectId: "ezequiel-service",
  storageBucket: "ezequiel-service.firebasestorage.app",
  messagingSenderId: "863994494743",
  appId: "1:863994494743:web:5b3369a223092d7eda8152",
  measurementId: "G-1LTRLNSFSH"
};

// Initialize Firebase if not already initialized
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
