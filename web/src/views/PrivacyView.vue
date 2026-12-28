<script setup>
// Visit statistics, in plain words for parents. Every sentence must stay true of
// lib/analytics.js and lib/analyticsCore.js: change them together.
import { onMounted, onUnmounted } from "vue";

let before = "";
onMounted(() => { before = document.title; document.title = "Privacy | Dar-al-Hikmah"; });
onUnmounted(() => { document.title = before; });
</script>

<template>
  <article class="privacy">
    <h1>Privacy</h1>
    <p>This page is about one thing: the statistics we collect about visits to this site. It does not describe everything the app stores, such as your family's account and learning records.</p>

    <h2>What we count</h2>
    <ul>
      <li>Which pages are opened. For the Wikido picture encyclopedia and its reading pages, that includes which topic or scene. An activity page is counted without saying which activity it is.</li>
      <li>If you arrive from another website, that website's main address.</li>
      <li>When someone creates an account or signs in (and whether with a password or with Google), finishes setting up a family, or asks for a package.</li>
      <li>When a visit starts, and how long pages are looked at.</li>
      <li>Your type of browser and device, operating system, screen size, language and approximate location.</li>
    </ul>
    <p>We do not put names, email addresses, account, family or child ids, or anything you type into forms or search boxes into these statistics.</p>

    <h2>Google Analytics</h2>
    <p>Google Analytics, a service from Google, processes these statistics for us. Your browser sends them to Google, so Google receives your IP address, which is used to work out the approximate location.</p>

    <h2>No advertising, no Google Analytics cookies</h2>
    <p>This site shows no advertising, and Google's advertising features are switched off for these statistics.</p>
    <p>Google Analytics does not save cookies here. Instead, a random number and a few details about the visit are kept in your browser tab's temporary storage. They last only as long as that tab: after you close it, a new visit gets a new number. (If your browser restores a closed tab, it may restore them too.)</p>

    <h2>What is not measured</h2>
    <p>We do not measure the private play link made for a child, family invitation links, the session screen where a child works through the day's activities, or the site owner's control panel.</p>
    <p>Other pages are counted, including ones a child may use, such as Explore and Phonics.</p>

    <h2>Signing in</h2>
    <p>If you sign in, the site keeps you signed in by saving information in your browser's storage. That is separate from these statistics.</p>

    <p class="back"><RouterLink to="/">Back to the home page</RouterLink></p>
  </article>
</template>

<style scoped>
.privacy { max-width: 640px; margin: 0 auto; line-height: 1.6; overflow-wrap: break-word; }
h1 { margin: 0 0 0.75rem; font-size: 1.6rem; }
h2 { margin: 1.5rem 0 0.4rem; font-size: 1.1rem; }
p, ul { margin: 0 0 0.75rem; color: var(--text2); }
ul { padding-left: 1.2rem; }
li { margin-bottom: 0.35rem; }
.back { margin-top: 1.75rem; }
.back a { display: inline-block; padding: 0.6rem 0; }
</style>
