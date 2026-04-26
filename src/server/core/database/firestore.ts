import { 
  collection, 
  getDocs, 
  getDoc, 
  doc, 
  setDoc, 
  updateDoc, 
  query, 
  where, 
  addDoc,
  Timestamp,
  deleteDoc,
  orderBy,
  limit
} from "firebase/firestore";
import { db as firestore } from "../../../lib/firebase.js";

export const db = firestore;

export {
  collection,
  getDocs,
  getDoc,
  doc,
  setDoc,
  updateDoc,
  query,
  where,
  addDoc,
  Timestamp,
  deleteDoc,
  orderBy,
  limit
};
