// App.js
// Expo + React Native app skeleton for "Costa Inc Corp" — login, chat (Firestore), radio player (expo-av), tabs.
// IMPORTANT: Replace Firebase config placeholders with your project's config.

import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Image, FlatList, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, collection, addDoc, query, orderBy, limit, onSnapshot, serverTimestamp, where, doc, getDoc, setDoc, updateDoc, getDocs } from 'firebase/firestore';
import { Audio } from 'expo-av';
import Constants from 'expo-constants';

// ------------- FIREBASE CONFIG - REPLACE WITH YOURS -------------
const firebaseConfig = {
  apiKey: 'REPLACE_API_KEY',
  authDomain: 'REPLACE_AUTH_DOMAIN',
  projectId: 'REPLACE_PROJECT_ID',
  storageBucket: 'REPLACE_STORAGE_BUCKET',
  messagingSenderId: 'REPLACE_MESSAGING_ID',
  appId: 'REPLACE_APP_ID',
};
// ---------------------------------------------------------------

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function LoadingScreen(){
  return (
    <View style={styles.center}><ActivityIndicator size="large"/></View>
  )
}

// --- Auth screens ---
function LoginScreen({ navigation }){
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [loading,setLoading] = useState(false);

  async function handleLogin(){
    setLoading(true);
    try{
      await signInWithEmailAndPassword(auth, email, password);
    }catch(e){
      Alert.alert('Error', e.message || 'No se pudo iniciar sesión');
    }finally{setLoading(false)}
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={styles.container}>
      <Image source={require('./assets/splash.png')} style={{width:120,height:120,marginBottom:12}}/>
      <Text style={styles.h1}>Costa Inc Corp</Text>
      <TextInput placeholder="Correo" value={email} onChangeText={setEmail} style={styles.input} keyboardType="email-address" autoCapitalize="none"/>
      <TextInput placeholder="Contraseña" value={password} onChangeText={setPassword} style={styles.input} secureTextEntry/>
      <TouchableOpacity style={styles.btnPrimary} onPress={handleLogin} disabled={loading}><Text style={styles.btnText}>{loading? 'Ingresando...' : 'Ingresar'}</Text></TouchableOpacity>
      <View style={{flexDirection:'row',gap:8,marginTop:12}}>
        <TouchableOpacity onPress={()=>navigation.navigate('Register')}><Text style={{color:'#a8d6ff'}}>Crear cuenta</Text></TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  )
}

function RegisterScreen({ navigation }){
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [name,setName] = useState('');
  const [birth,setBirth] = useState('');
  const [loading,setLoading] = useState(false);

  async function handleRegister(){
    if(!email||!password||!name) return Alert.alert('Completa los campos');
    setLoading(true);
    try{
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const uid = cred.user.uid;
      // create user doc
      await setDoc(doc(db,'users',uid), { email, name, birth: birth||null, role:'user', status:'active', createdAt: serverTimestamp() });
    }catch(e){
      Alert.alert('Error', e.message || 'No se pudo crear la cuenta')
    }finally{setLoading(false)}
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={styles.container}>
      <Text style={styles.h1}>Crear cuenta</Text>
      <TextInput placeholder="Nombre completo" value={name} onChangeText={setName} style={styles.input}/>
      <TextInput placeholder="Correo" value={email} onChangeText={setEmail} style={styles.input} keyboardType="email-address" autoCapitalize="none"/>
      <TextInput placeholder="Contraseña" value={password} onChangeText={setPassword} style={styles.input} secureTextEntry/>
      <TextInput placeholder="Fecha de nacimiento (YYYY-MM-DD)" value={birth} onChangeText={setBirth} style={styles.input}/>
      <TouchableOpacity style={styles.btnPrimary} onPress={handleRegister} disabled={loading}><Text style={styles.btnText}>{loading? 'Creando...' : 'Crear cuenta'}</Text></TouchableOpacity>
    </KeyboardAvoidingView>
  )
}

// --- Main app tabs ---
function ChatScreen(){
  const [messages,setMessages] = useState([]);
  const [text,setText] = useState('');
  const user = auth.currentUser;

  useEffect(()=>{
    const q = query(collection(db,'messages'), orderBy('createdAt','desc'), limit(50));
    const unsub = onSnapshot(q, qsnap=>{
      const arr = [];
      qsnap.forEach(doc=>arr.push({id:doc.id, ...doc.data()}));
      setMessages(arr.reverse());
    });
    return ()=>unsub();
  },[])

  async function send(){
    if(!text.trim()) return;
    await addDoc(collection(db,'messages'),{ text: text.trim(), userId: user.uid, name: user.email, createdAt: serverTimestamp() });
    setText('');
  }

  return (
    <View style={{flex:1}}>
      <FlatList data={messages} keyExtractor={i=>i.id} renderItem={({item})=> (
        <View style={[styles.msg, item.userId===user.uid ? styles.msgMe : styles.msgOther] }>
          <Text style={{fontWeight:'700',marginBottom:4}}>{item.name}</Text>
          <Text>{item.text}</Text>
        </View>
      )} contentContainerStyle={{padding:12}}/>

      <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} keyboardVerticalOffset={90} style={styles.composer}>
        <TextInput placeholder="Escribe un mensaje" value={text} onChangeText={setText} style={styles.composerInput}/>
        <TouchableOpacity style={styles.sendBtn} onPress={send}><Text>Enviar</Text></TouchableOpacity>
      </KeyboardAvoidingView>
    </View>
  )
}

function RadioScreen(){
  const [isPlaying,setIsPlaying] = useState(false);
  const [soundObj,setSoundObj] = useState(null);
  const STREAM_URL = 'https://stream.zeno.fm/9mzhnxawguouv';
  const soundRef = useRef(null);

  useEffect(()=>{ return ()=>{ if(soundRef.current){ soundRef.current.unloadAsync().catch(()=>{}); } } },[])

  async function toggle(){
    if(!soundRef.current){
      const { sound } = await Audio.Sound.createAsync({ uri: STREAM_URL }, { shouldPlay:true, staysActiveInBackground:true });
      soundRef.current = sound;
      setIsPlaying(true);
      // note: metadata often blocked by CORS; implement server proxy if you need ICY metadata
    }else{
      const status = await soundRef.current.getStatusAsync();
      if(status.isPlaying){ await soundRef.current.pauseAsync(); setIsPlaying(false); }
      else { await soundRef.current.playAsync(); setIsPlaying(true); }
    }
  }

  return (
    <View style={styles.center}>
      <Image source={require('./assets/splash.png')} style={{width:160,height:160,borderRadius:80,marginBottom:12}}/>
      <Text style={{fontSize:16,fontWeight:'700'}}>Costa Radio</Text>
      <Text style={{color:'#a7b3c6',marginBottom:8}}>Stream en vivo</Text>
      <TouchableOpacity style={styles.playBtn} onPress={toggle}>
        <Text style={{fontSize:18}}>{isPlaying? '❚❚' : '►'}</Text>
      </TouchableOpacity>
      <Text style={{marginTop:12,color:'#8ea6c0'}}>Fuente: stream.zeno.fm/9mzhnxawguouv</Text>
    </View>
  )
}

function OfficeScreen(){
  const user = auth.currentUser;
  const [users,setUsers] = useState([]);
  const [isAdmin,setIsAdmin] = useState(false);

  useEffect(()=>{
    async function check(){
      if(!user) return;
      const udoc = await getDoc(doc(db,'users',user.uid));
      const data = udoc.data();
      setIsAdmin(data?.role==='admin');
    }
    check();
  },[])

  async function loadUsers(){
    const q = query(collection(db,'users'));
    const snap = await getDocs(q);
    const arr = [];
    snap.forEach(d=>arr.push({ id:d.id, ...d.data() }));
    setUsers(arr);
  }

  useEffect(()=>{ if(isAdmin) loadUsers(); },[isAdmin])

  async function toggleBan(u){
    const newStatus = u.status==='active' ? 'suspended' : 'active';
    await updateDoc(doc(db,'users',u.id), { status: newStatus });
    Alert.alert('Hecho', `Usuario ${u.email} ahora ${newStatus}`);
    loadUsers();
  }

  return (
    <View style={{flex:1,padding:12}}>
      <Text style={styles.h2}>Oficina</Text>
      <Text style={styles.muted}>Centro administrativo y contactos.</Text>
      {isAdmin ? (
        <View style={{marginTop:12}}>
          <Text style={{fontWeight:'700',marginBottom:8}}>Panel Admin - Usuarios</Text>
          <FlatList data={users} keyExtractor={i=>i.id} renderItem={({item})=> (
            <View style={styles.userRow}>
              <View>
                <Text style={{fontWeight:'700'}}>{item.name || item.email}</Text>
                <Text style={styles.muted}>{item.email}</Text>
                <Text style={styles.muted}>Status: {item.status}</Text>
              </View>
              <TouchableOpacity style={styles.ghostBtn} onPress={()=>toggleBan(item)}><Text>{item.status==='active' ? 'Suspender' : 'Reactivar'}</Text></TouchableOpacity>
            </View>
          )} />
        </View>
      ) : (
        <Text style={{marginTop:12}}>No tienes permisos de admin en este dispositivo.</Text>
      )}

    </View>
  )
}

function TeamScreen(){
  const team = [
    { name: 'David Villegas Mendieta', role:'CEO' },
    { name: 'Sergio Parra', role:'Vocero' },
    { name: 'Fernando Alvarez Sanchez', role:'Vicepresidente' },
  ];

  return (
    <View style={{flex:1,padding:12}}>
      <Text style={styles.h2}>Colaboradores</Text>
      <FlatList data={team} keyExtractor={(i)=>i.name} renderItem={({item})=> (
        <View style={styles.personRow}><View style={styles.avatarSmall}><Text style={{color:'#fff'}}>{item.name.split(' ').map(n=>n[0]).slice(0,2).join('')}</Text></View><View style={{marginLeft:8}}><Text style={{fontWeight:'700'}}>{item.name}</Text><Text style={styles.muted}>{item.role}</Text></View></View>
      )} />
    </View>
  )
}

function MainTabs(){
  return (
    <Tab.Navigator screenOptions={{ headerShown:false }}>
      <Tab.Screen name="Chat" component={ChatScreen} />
      <Tab.Screen name="Radio" component={RadioScreen} />
      <Tab.Screen name="Office" component={OfficeScreen} />
      <Tab.Screen name="Team" component={TeamScreen} />
    </Tab.Navigator>
  )
}

export default function App(){
  const [loading,setLoading] = useState(true);
  const [user,setUser] = useState(null);

  useEffect(()=>{
    const unsub = onAuthStateChanged(auth, async (u)=>{
      if(u){
        // check if user is suspended
        try{
          const udoc = await getDoc(doc(db,'users',u.uid));
          const data = udoc.data();
          if(data?.status === 'suspended'){
            await signOut(auth);
            Alert.alert('Cuenta suspendida', 'Tu cuenta ha sido suspendida. Contacta al administrador.');
            setUser(null);
          } else {
            setUser(u);
          }
        }catch(e){ setUser(u) }
      } else setUser(null);
      setLoading(false);
    });
    return ()=>unsub();
  },[])

  if(loading) return <LoadingScreen />

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown:false }}>
        { !user ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : (
          <Stack.Screen name="Main" component={MainTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  )
}


const styles = StyleSheet.create({
  container:{flex:1,alignItems:'center',justifyContent:'center',padding:20,backgroundColor:'#071029'},
  center:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#071029'},
  h1:{fontSize:22,fontWeight:'800',color:'#e6eef8',marginBottom:12},
  h2:{fontSize:18,fontWeight:'800',color:'#e6eef8'},
  input:{width:'100%',padding:12,backgroundColor:'rgba(255,255,255,0.03)',borderRadius:10,color:'#e6eef8',marginBottom:10},
  btnPrimary:{backgroundColor:'#06b6d4',padding:12,borderRadius:10,width:'100%',alignItems:'center'},
  btnText:{fontWeight:'800',color:'#031025'},
  msg:{padding:10,borderRadius:10,marginBottom:8},
  msgMe:{alignSelf:'flex-end',backgroundColor:'rgba(0,240,176,0.08)'},
  msgOther:{alignSelf:'flex-start',backgroundColor:'rgba(255,255,255,0.03)'},
  composer:{flexDirection:'row',padding:8,borderTopWidth:1,borderTopColor:'rgba(255,255,255,0.03)',alignItems:'center'},
  composerInput:{flex:1,padding:10,backgroundColor:'rgba(255,255,255,0.02)',borderRadius:8,color:'#fff'},
  sendBtn:{padding:10,marginLeft:8,backgroundColor:'#aef3d1',borderRadius:8},
  playBtn:{marginTop:12,backgroundColor:'#aef3d1',padding:18,borderRadius:999},
  muted:{color:'#8ea6c0'},
  userRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:10,backgroundColor:'rgba(255,255,255,0.02)',borderRadius:10,marginBottom:8},
  ghostBtn:{padding:8,backgroundColor:'rgba(255,255,255,0.02)',borderRadius:8},
  personRow:{flexDirection:'row',alignItems:'center',padding:8,borderRadius:8,backgroundColor:'rgba(255,255,255,0.01)',marginBottom:8},
  avatarSmall:{width:44,height:44,borderRadius:8,backgroundColor:'#06b6d4',alignItems:'center',justifyContent:'center'},
});

/*
README (setup quick guide)

1) Requisitos
   - Node.js 16+
   - Expo CLI (npm install -g expo-cli) or use npx expo

2) Inicializar proyecto
   - Crea carpeta, coloca este App.js
   - Crea carpeta assets con splash.png (recomendado tu logo) y actualiza require path
   - package.json dependencias (ejemplo):
     {
       "dependencies": {
         "expo": "~48.0.0",
         "expo-av": "~13.0.0",
         "firebase": "9.22.1",
         "react": "18.2.0",
         "react-native": "0.71.8",
         "@react-navigation/native": "^6.1.6",
         "@react-navigation/native-stack": "^6.9.12",
         "@react-navigation/bottom-tabs": "^6.5.7"
       }
     }

3) Firebase
   - Crea proyecto en Firebase console
   - Habilita Authentication (Email/Password)
   - Crea Firestore en modo de pruebas (dev) y luego reglas
   - Copia config al inicio de App.js

4) Probar
   - Ejecuta: expo start
   - Abre en Expo Go (Android/iOS) o emulador

5) Producción / Publicar
   - Para Android: expo build:android (o eas build - para managed workflow modern)
   - Para iOS: usa EAS Build (recomendado) y cuenta Apple Developer
   - Sigue instrucciones de Google Play Console y App Store Connect (íconos, capturas, políticas)

6) Notas importantes
   - Eliminación de usuarios de Firebase Auth requiere Admin SDK (servidor). En app manejamos un campo status en Firestore para suspender.
   - Para obtener metadatos ICY del stream necesitas un proxy servidor (por CORS).
   - Para notificaciones push usar expo-notifications y configurar credenciales APNs/FCM.

Si querés que te arme el proyecto completo (carpeta, package.json, assets, y configuraciones EAS) te lo preparo y te entrego un ZIP listo para ejecutar. También puedo agregar:
 - Panel admin web (React) que use Admin SDK para borrar cuentas.
 - Proxy pequeño en Node.js para leer metadatos ICY del stream.
*/
