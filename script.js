// Set your API key here
const API_KEY = 'JQObggoFlrFL17FCsDFFXdGKcYNVlZsrm1siK0zV';
const BASE_URL = "https://api.watchmode.com/v1";
const IMAGE_BASE_URL = "https://image.tmdb.org/t/p/original";
const THUMBNAIL_BASE_URL = "https://image.tmdb.org/t/p/w500";

// Simple API call function
async function apiCall(url, options = {}) {
  try {
    const response = await fetch(url, options);
    
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('API call failed:', error);
    throw error;
  }
}



// Popular Movies Slider
const backgroundContainer = document.getElementById("background-container");
const details = document.getElementById("details");
const detailsTitle = document.getElementById("details-title");
const detailsOverview = document.getElementById("details-overview");

let currentIndex = 0;
let movies = [];

async function fetchPopularMovies() {
  try {
    const data = await apiCall(
      `${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie&limit=10`
    );
    
    movies = data.titles || [];

    if (movies.length > 0) {
      // Get detailed information for the first few movies
      const detailedMovies = [];
      for (let i = 0; i < Math.min(movies.length, 5); i++) {
        try {
          const details = await apiCall(
            `${BASE_URL}/title/${movies[i].id}/details/?apiKey=${API_KEY}`
          );
          detailedMovies.push(details);
        } catch (error) {
          console.log('Error fetching movie details:', error);
          detailedMovies.push(movies[i]);
        }
      }
      
      setupBackgrounds(detailedMovies);
      updateContent(detailedMovies[0]);
      startAutoSlide();
      detailsTitle.textContent = detailedMovies[0].title;
      detailsOverview.textContent = detailedMovies[0].plot_overview || 'No overview available';
      details.style.opacity = "1"; 
      movies = detailedMovies; 
    }
  } catch (error) {
    console.error('Error fetching popular movies:', error);
  }
}

function setupBackgrounds(movies) {
  movies.forEach((movie, index) => {
    const bgDiv = document.createElement("div");
    bgDiv.classList.add("background");
    const backgroundImage = movie.backdrop || movie.posterLarge || movie.poster;
    if (backgroundImage) {
      bgDiv.style.backgroundImage = `url('${backgroundImage}')`;
    }
    bgDiv.dataset.index = index;
    backgroundContainer.appendChild(bgDiv);
  });
}

function updateContent(movie) {
  const backgrounds = document.querySelectorAll(".background");
  backgrounds.forEach((bg) => (bg.style.opacity = "0"));
  const currentBg = document.querySelector(
    `.background[data-index="${currentIndex}"]`
  );
  if (currentBg) currentBg.style.opacity = "1";

  setTimeout(() => {
    detailsTitle.textContent = movie.title;
    detailsOverview.textContent = movie.plot_overview || 'No overview available';
  }, 500);
}

function startAutoSlide() {
  setInterval(() => {
    currentIndex = (currentIndex + 1) % movies.length;
    updateContent(movies[currentIndex]);
  }, 5000);
}

// Trending Movies Cards
const cardContainer = document.getElementById("card-container");

async function fetchTrendingMovies() {
  try {
    const data = await apiCall(
      `${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie&limit=20&sort_by=popularity_desc`
    );
    
    const trendingMovies = data.titles || [];

    // Get detailed information for trending movies
    const detailedTrendingMovies = [];
    for (let i = 0; i < Math.min(trendingMovies.length, 10); i++) {
      try {
        const details = await apiCall(
          `${BASE_URL}/title/${trendingMovies[i].id}/details/?apiKey=${API_KEY}`
        );
        detailedTrendingMovies.push(details);
      } catch (error) {
        console.log('Error fetching movie details:', error);
        detailedTrendingMovies.push(trendingMovies[i]);
      }
    }

    detailedTrendingMovies.filter(movie => movie).forEach((movie) => {
      const card = document.createElement("div");
      card.classList.add("card");

      card.innerHTML = `
            <div class="border-effect"></div>
        <img src="${movie.poster || movie.posterMedium || '/placeholder-image.jpg'}" alt="${
        movie.title
      }" />
        <div class="card-details">
          <h3>${movie.title}</h3>
          <p>Release Date: ${movie.release_date || 'Unknown'}</p>
          <p>Rating: ${movie.user_rating || 'N/A'}</p>
        </div>
      `;
      cardContainer.appendChild(card);
    });
  } catch (error) {
    console.error('Error fetching trending movies:', error);
  }
}

// Initialize app components
async function initializeApp() {
  try {
    await fetchPopularMovies();
    await fetchTrendingMovies();
    await fetchGenres();
    fetchRecommendations();
  } catch (error) {
    console.error('Error initializing app:', error);
  }
}



// Call the initialization
initializeApp();

const genreDropdown = document.getElementById("genre-dropdown");
const genreTitle = document.getElementById("genre-title");
const genreMoviesContainer = document.getElementById("genre-movies");

let currentMovies = []; 

async function fetchGenres() {
  try {
    const data = await apiCall(
      `${BASE_URL}/genres/?apiKey=${API_KEY}`
    );
    
    const genres = data || [];

    // Filter for movie-relevant genres
    const movieGenres = genres.filter(genre => 
      ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Drama', 
       'Family', 'Fantasy', 'Horror', 'Mystery', 'Romance', 'Science Fiction', 
       'Thriller', 'War', 'Western'].includes(genre.name)
    );

    movieGenres.forEach((genre) => {
      const option = document.createElement("option");
      option.value = genre.id;
      option.textContent = genre.name;
      genreDropdown.appendChild(option);
    });

    // Set a default genre (Action or the first genre in the list)
    if (movieGenres.length > 0) {
      const defaultGenreId =
        movieGenres.find((g) => g.name === "Action")?.id || movieGenres[0].id;
      genreDropdown.value = defaultGenreId;
      fetchMoviesForSelectedGenre(
        defaultGenreId,
        movieGenres.find((g) => g.id === defaultGenreId)?.name
      );
    }
  } catch (error) {
    console.error('Error fetching genres:', error);
    // Show a user-friendly message or fallback content
  }
}

async function fetchMoviesByGenre(genreId) {
  try {
    if (!genreId) {
      console.log('Invalid genreId:', genreId);
      return [];
    }
    
    const data = await apiCall(
      `${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie&genres=${genreId}&limit=20`
    );
    
    return data.titles || [];
  } catch (error) {
    console.log('Error fetching movies by genre:', error);
    return [];
  }
}

async function fetchMoviesForSelectedGenre(genreId, genreName) {
  if (!genreId) return;
  genreTitle.textContent = genreName;

  const movies = await fetchMoviesByGenre(genreId);

  // Get detailed information
  const detailedMovies = [];
  for (let i = 0; i < Math.min(movies.length, 10); i++) {
    try {
      const details = await apiCall(
        `${BASE_URL}/title/${movies[i].id}/details/?apiKey=${API_KEY}`
      );
      detailedMovies.push(details);
    } catch (error) {
      console.log('Error fetching movie details:', error);
      detailedMovies.push(movies[i]);
    }
  }
  
  currentMovies = detailedMovies.filter(movie => movie); 

  genreMoviesContainer.innerHTML = "";
  currentMovies.forEach((movie) => {
    const card = document.createElement("div");
    card.classList.add("card");
    card.innerHTML = `
           <div class="border-effect"></div>
      <img src="${movie.poster || movie.posterMedium || '/placeholder-image.jpg'}" alt="${
      movie.title
    }" />
      <div class="card-details">
        <h3>${movie.title}</h3>
        <p>Release Date: ${movie.release_date || 'Unknown'}</p>
        <p>Rating: ${movie.user_rating || 'N/A'}</p>
      </div>
    `;
    genreMoviesContainer.appendChild(card);
  });
}

genreDropdown.addEventListener("change", async (event) => {
  const selectedGenreId = event.target.value;
  const selectedGenreText =
    event.target.options[event.target.selectedIndex].text;

  
  genreMoviesContainer.innerHTML = "";
  currentMovies.forEach((movie) => {
    const card = document.createElement("div");
    card.classList.add("card");
    card.innerHTML = `
      <img src="${movie.poster || movie.posterMedium || '/placeholder-image.jpg'}" alt="${
      movie.title
    }" />
      <div class="card-details">
        <h3>${movie.title}</h3>
        <p>Release Date: ${movie.release_date || 'Unknown'}</p>
        <p>Rating: ${movie.user_rating || 'N/A'}</p>
      </div>
    `;
    genreMoviesContainer.appendChild(card);
  });

  fetchMoviesForSelectedGenre(selectedGenreId, selectedGenreText);
});



async function fetchRecommendations() {
  try {
    // Get user's favorite genres from localStorage
    const favorites = JSON.parse(localStorage.getItem('movieFavorites')) || [];
    const watchlist = JSON.parse(localStorage.getItem('movieWatchlist')) || [];
    
    let recommendedMovies = [];
    
    if (favorites.length > 0 || watchlist.length > 0) {
      const userMovies = [...favorites, ...watchlist];
      const userGenres = getUserPreferredGenres(userMovies);
      
      if (userGenres.length > 0) {
        const genreId = userGenres[0]; 
        try {
          const data = await apiCall(
            `${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie&genres=${genreId}&limit=10&sort_by=popularity_desc`
          );
          
          if (data.titles) {
            const detailedRecommendations = [];
            for (let i = 0; i < Math.min(data.titles.length, 6); i++) {
              try {
                const details = await apiCall(
                  `${BASE_URL}/title/${data.titles[i].id}/details/?apiKey=${API_KEY}`
                );
                detailedRecommendations.push(details);
              } catch (error) {
                console.log('Error fetching recommendation details:', error);
                detailedRecommendations.push(data.titles[i]);
              }
            }
            
            recommendedMovies = detailedRecommendations.filter(movie => 
              movie && !userMovies.some(userMovie => userMovie.id === movie.id)
            );
          }
        } catch (error) {
          console.log('Error fetching genre recommendations:', error);
        }
      }
    }
    
    if (recommendedMovies.length === 0) {
      try {
        const data = await apiCall(
          `${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie&limit=6&sort_by=popularity_desc`
        );
        
        if (data.titles) {
          const detailedRecommendations = [];
          for (const movie of data.titles) {
            try {
              const details = await apiCall(
                `${BASE_URL}/title/${movie.id}/details/?apiKey=${API_KEY}`
              );
              detailedRecommendations.push(details);
            } catch (error) {
              console.log('Error fetching fallback details:', error);
              detailedRecommendations.push(movie);
            }
          }
          
          recommendedMovies = detailedRecommendations.filter(movie => movie);
        }
      } catch (error) {
        console.log('Error fetching popular movies:', error);
      }
    }
    
    displayRecommendations(recommendedMovies);
  } catch (error) {
    console.error('Error fetching recommendations:', error);
    displayRecommendations([]);
  }
}

function getUserPreferredGenres(userMovies) {
  const genreCount = {};
  
  userMovies.forEach(movie => {
    if (movie.genres) {
      movie.genres.forEach(genreId => {
        genreCount[genreId] = (genreCount[genreId] || 0) + 1;
      });
    }
  });
  
  // Sort genres by frequency and return most common ones
  return Object.entries(genreCount)
    .sort((a, b) => b[1] - a[1])
    .map(([genreId]) => parseInt(genreId))
    .slice(0, 3);
}

function displayRecommendations(movies) {
  if (movies.length === 0) return;
  
  // Create recommendations section
  let recommendationsSection = document.getElementById('recommendations-section');
  if (!recommendationsSection) {
    recommendationsSection = document.createElement('section');
    recommendationsSection.id = 'recommendations-section';
    recommendationsSection.className = 'recommendations';
    recommendationsSection.innerHTML = `
      <h2 id="recommendations-title">Recommended For You</h2>
      <div id="recommendations-container" class="card-container"></div>
    `;
    
    // Insert before the genre section
    const genreSection = document.getElementById('genre');
    genreSection.parentNode.insertBefore(recommendationsSection, genreSection);
  }
  
  const recommendationsContainer = document.getElementById('recommendations-container');
  recommendationsContainer.innerHTML = '';
  
  movies.forEach((movie) => {
    const card = document.createElement('div');
    card.classList.add('card');
    card.innerHTML = `
      <div class="border-effect"></div>
      <img src="${movie.poster || movie.posterMedium || '/placeholder-image.jpg'}" alt="${movie.title}" />
      <div class="card-details">
        <h3>${movie.title}</h3>
        <p>Release Date: ${movie.release_date || 'Unknown'}</p>
        <p>Rating: ${movie.user_rating || 'N/A'}</p>
        <div class="recommendation-actions">
          <button class="rec-btn favorite" onclick="addToFavorites(${JSON.stringify(movie).replace(/"/g, '&quot;')})">
            ❤️ Add to Favorites
          </button>
        </div>
      </div>
    `;
    recommendationsContainer.appendChild(card);
  });
}

function addToFavorites(movie) {
  let favorites = JSON.parse(localStorage.getItem('movieFavorites')) || [];
  
  if (!favorites.some(fav => fav.id === movie.id)) {
    favorites.push(movie);
    localStorage.setItem('movieFavorites', JSON.stringify(favorites));
    
    showRecommendationNotification('Added to favorites!', 'success');
    
    fetchRecommendations();
  } else {
    showRecommendationNotification('Already in favorites', 'info');
  }
}

function showRecommendationNotification(message, type) {
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 80px;
    right: 20px;
    padding: 15px 25px;
    background: ${type === 'success' ? '#28a745' : '#17a2b8'};
    color: white;
    border-radius: 10px;
    z-index: 1000;
    font-weight: bold;
    transform: translateX(400px);
    transition: transform 0.3s ease;
  `;
  notification.textContent = message;
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.transform = 'translateX(0)';
  }, 100);
  
  setTimeout(() => {
    notification.style.transform = 'translateX(400px)';
    setTimeout(() => {
      document.body.removeChild(notification);
    }, 300);
  }, 3000);
}

function searchPage() {
  window.location.href = "find.html";
}



// Mobile Navigation Toggle
function initializeMobileNavigation() {
  const menuToggle = document.getElementById('menu-toggle');
  const navLinks = document.querySelector('.nav-links');
  
  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', () => {
      menuToggle.classList.toggle('active');
      navLinks.classList.toggle('mobile-open');
    });
    
    // Close menu when clicking on links
    navLinks.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') {
        menuToggle.classList.remove('active');
        navLinks.classList.remove('mobile-open');
      }
    });
    
    // Close menu when clicking outside
    document.addEventListener('click', (e) => {
      if (!menuToggle.contains(e.target) && !navLinks.contains(e.target)) {
        menuToggle.classList.remove('active');
        navLinks.classList.remove('mobile-open');
      }
    });
  }
}

// Initialize mobile navigation when DOM is loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeMobileNavigation);
} else {
  initializeMobileNavigation();
}