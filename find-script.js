
const API_KEY = "JQObggoFlrFL17FCsDFFXdGKcYNVlZsrm1siK0zV";
const BASE_URL = "https://api.watchmode.com/v1";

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

const searchBar = document.getElementById("search-bar");
const searchSuggestions = document.getElementById("search-suggestions");
const movieContainer = document.getElementById("movie-container");
const moviesGrid = document.getElementById("movies-grid");
const loadingSpinner = document.getElementById("loading-spinner");
const movieModal = document.getElementById("movie-modal");
const modalBody = document.getElementById("modal-body");
const modalClose = document.getElementById("modal-close");
const notification = document.getElementById("notification");

let currentMovies = [];
let currentPage = 1;
let isLoading = false;
let hasMoreResults = true;
let lastSearchQuery = '';
let totalMoviesDisplayed = 0;
let suggestionTimeout = null;


function showLoading() {
  loadingSpinner.style.display = 'flex';
}

function hideLoading() {
  loadingSpinner.style.display = 'none';
}

function showNotification(message, type = 'info') {
  notification.textContent = message;
  notification.className = `notification ${type} show`;
  setTimeout(() => {
    notification.classList.remove('show');
  }, 3000);
}

// Initialize the page
async function initializePage() {
  setupEventListeners();
  setupMobileNavigation();
}

// Setup event listeners
function setupEventListeners() {
  searchBar.addEventListener("keyup", handleSearchInput);
  searchBar.addEventListener("focus", showSuggestions);
  searchBar.addEventListener("blur", hideSuggestionsDelayed);
  
  modalClose.addEventListener('click', closeModal);
  movieModal.addEventListener('click', (e) => {
    if (e.target === movieModal) closeModal();
  });
}

// Mobile Navigation
function setupMobileNavigation() {
  const menuToggle = document.getElementById('menu-toggle');
  const navLinks = document.querySelector('.nav-links');
  
  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', () => {
      navLinks.classList.toggle('mobile-open');
      menuToggle.classList.toggle('active');
    });
    
    navLinks.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') {
        navLinks.classList.remove('mobile-open');
        menuToggle.classList.remove('active');
      }
    });
  }
}

// Search input handler with auto-suggestions
async function handleSearchInput(e) {
  const query = e.target.value.trim();
  
  if (e.key === "Enter" && query !== "") {
    hideSuggestions();
    await performSearch();
    return;
  }
  
  // Clear previous timeout
  if (suggestionTimeout) {
    clearTimeout(suggestionTimeout);
  }
  
  // Debounce suggestions
  suggestionTimeout = setTimeout(async () => {
    if (query.length >= 2) {
      await loadSuggestions(query);
    } else {
      hideSuggestions();
    }
  }, 300);
}

// Load and display search suggestions
async function loadSuggestions(query) {
  try {
    const data = await apiCall(
      `${BASE_URL}/autocomplete-search/?apiKey=${API_KEY}&search_value=${encodeURIComponent(query)}&search_type=movie`
    );
    
    if (data.results && data.results.length > 0) {
      displaySuggestions(data.results.slice(0, 5));
    } else {
      hideSuggestions();
    }
  } catch (error) {
    console.log('Error loading suggestions:', error);
    hideSuggestions();
  }
}

// Display suggestions in dropdown
function displaySuggestions(suggestions) {
  const suggestionElements = suggestions.map(movie => `
    <div class="suggestion-item" onclick="selectSuggestion('${movie.name.replace(/'/g, "\\'")}', ${movie.id})">
      <img src="${movie.image_url || '/placeholder-image.jpg'}" alt="${movie.name.replace(/"/g, '&quot;')}" class="suggestion-poster" />
      <div class="suggestion-info">
        <div class="suggestion-title">${movie.name}</div>
        <div class="suggestion-meta">${movie.year || 'Unknown'} • ${movie.type || 'Movie'}</div>
      </div>
    </div>
  `).join('');
  
  searchSuggestions.innerHTML = suggestionElements;
  searchSuggestions.style.display = 'block';
}

// Select a suggestion
function selectSuggestion(title, movieId) {
  searchBar.value = title;
  hideSuggestions();
  
  setTimeout(() => {
    openMovieModal(movieId);
  }, 100);
}

// Show suggestions
function showSuggestions() {
  if (searchSuggestions.innerHTML.trim() && searchBar.value.length >= 2) {
    searchSuggestions.style.display = 'block';
  }
}

// Hide suggestions
function hideSuggestions() {
  searchSuggestions.style.display = 'none';
}

// Hide suggestions with delay (for blur event)
function hideSuggestionsDelayed() {
  setTimeout(hideSuggestions, 150);
}

// Reset pagination
function resetPagination() {
  currentPage = 1;
  isLoading = false;
  hasMoreResults = true;
  totalMoviesDisplayed = 0;
}

// Clear results
function clearResults() {
  movieContainer.innerHTML = "";
  moviesGrid.innerHTML = "";
}

// Perform search
async function performSearch() {
  const query = searchBar.value.trim();
  if (!query) {
    showNotification('Please enter a search term', 'warning');
    return;
  }
  
  resetPagination();
  lastSearchQuery = query;
  
  showLoading();
  clearResults();
  
  try {
    const movies = await searchMoviesWithFilters(query, true);
    
    if (movies && movies.length > 0) {
      currentMovies = movies;
      totalMoviesDisplayed = movies.length;
      displayMoviesGrid(movies);
    } else {
      showNotification('No movies found. Try different search terms.', 'warning');
      
      moviesGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 60px;">
          <h3 style="color: #00e0ff; margin-bottom: 20px;">No Results Found</h3>
          <p style="color: #888; margin-bottom: 30px;">We couldn't find any movies matching "${query}"</p>
          <p style="color: #666;">Try checking your spelling or using different keywords</p>
        </div>
      `;
      moviesGrid.style.display = 'grid';
    }
  } catch (error) {
    console.error('Search error:', error);
    showNotification(`Search failed: ${error.message}`, 'warning');
    
    moviesGrid.innerHTML = `
      <div class="error-state" style="grid-column: 1 / -1; text-align: center; padding: 60px;">
        <h3 style="color: #ff6b6b; margin-bottom: 20px;">Search Error</h3>
        <p style="color: #888; margin-bottom: 20px;">There was a problem with your search</p>
        <button onclick="performSearch()" style="margin-top: 20px; padding: 10px 20px; background: #00e0ff; color: black; border: none; border-radius: 5px; cursor: pointer;">
          Try Again
        </button>
      </div>
    `;
    moviesGrid.style.display = 'grid';
  }
  
  hideLoading();
}

// Search movies with filters
async function searchMoviesWithFilters(query, resetSearch = true) {
  try {
    console.log('=== SEARCH MOVIES WITH FILTERS START ===');
    console.log('Query:', query);
    console.log('Reset search:', resetSearch);
    
    if (resetSearch) {
      currentPage = 1;
    }
    
    console.log('Current page:', currentPage);
    
    // First, get search results with proper error handling
    const searchUrl = `${BASE_URL}/autocomplete-search/?apiKey=${API_KEY}&search_value=${encodeURIComponent(query)}&search_type=movie`;
    console.log('Making search request to:', searchUrl);
    
    let searchData;
    try {
      searchData = await apiCall(searchUrl);
    } catch (error) {
      console.log('Search API error:', error);
      
      console.log('Trying list-titles endpoint with manual filtering...');
      
      const fallbackUrl = `${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie&limit=100`;
      const fallbackData = await apiCall(fallbackUrl);
      
      console.log('Fallback API response structure:', {
        hasData: !!fallbackData,
        hasTitles: !!fallbackData.titles,
        titlesCount: fallbackData.titles?.length || 0,
        firstTitle: fallbackData.titles?.[0]
      });
      
      if (!fallbackData.titles || fallbackData.titles.length === 0) {
        console.log('No titles in fallback response');
        return [];
      }
      
      // Filter titles by query manually
      const queryLower = query.toLowerCase();
      const matchingTitles = fallbackData.titles.filter(movie => {
        const hasTitle = movie.title && typeof movie.title === 'string';
        if (!hasTitle) {
          console.log('Movie missing title:', movie);
          return false;
        }
        return movie.title.toLowerCase().includes(queryLower);
      });
      
      console.log(`Found ${matchingTitles.length} matching titles from ${fallbackData.titles.length} total`);
      
      if (matchingTitles.length === 0) {
        console.log('No matching titles found after filtering');
        return [];
      }
      
      // Create search data structure to match expected format
      searchData = {
        results: matchingTitles.map(movie => ({
          id: movie.id,
          name: movie.title,
          image_url: movie.poster,
          year: movie.year,
          type: 'movie'
        }))
      };
      
      console.log('Converted fallback data to search format:', {
        resultsCount: searchData.results.length,
        firstResult: searchData.results[0]
      });
    }
    
    if (!searchData.results || searchData.results.length === 0) {
      console.log('No search results found in API response');
      return [];
    }
    
    console.log('First few search results:', searchData.results.slice(0, 3));
    
    // Calculate pagination
    const resultsPerPage = 20;
    const startIndex = (currentPage - 1) * resultsPerPage;
    const endIndex = startIndex + resultsPerPage;
    const paginatedResults = searchData.results.slice(startIndex, endIndex);
    
    console.log('Pagination - Start:', startIndex, 'End:', endIndex);
    console.log('Paginated results count:', paginatedResults.length);
    
    if (paginatedResults.length === 0) {
      console.log('No results after pagination');
      hasMoreResults = false;
      return [];
    }
    
    console.log('Processing movie details for', paginatedResults.length, 'movies');
    
    // Get detailed information for search results with enhanced error handling
    const detailedMovies = [];
    const failedRequests = [];
    
    for (let i = 0; i < paginatedResults.length; i++) {
      const movie = paginatedResults[i];
      const movieName = movie.name || movie.title || 'Unknown';
      console.log(`Processing movie ${i + 1}/${paginatedResults.length}: ${movieName} (ID: ${movie.id})`);
      
      try {
        const detailUrl = `${BASE_URL}/title/${movie.id}/details/?apiKey=${API_KEY}`;
        console.log(`Fetching details from: ${detailUrl}`);
        
        const movieDetails = await apiCall(detailUrl);
        
        // Validate and enhance movie details
        const enhancedMovie = {
          id: movieDetails.id || movie.id,
          title: movieDetails.title || movieName,
          year: movieDetails.year || movie.year || 'Unknown',
          poster: movieDetails.poster || movie.image_url || '/placeholder-image.jpg',
          posterMedium: movieDetails.posterMedium || movieDetails.poster || movie.image_url,
          user_rating: movieDetails.user_rating || null,
          genre_names: movieDetails.genre_names || [],
          genres: movieDetails.genres || [],
          plot_overview: movieDetails.plot_overview || 'No plot summary available',
          runtime_minutes: movieDetails.runtime_minutes || null,
          release_date: movieDetails.release_date || null,
          original_language: movieDetails.original_language || null,
          popularity_percentile: movieDetails.popularity_percentile || 0,
          streaming_sources: []
        };
        
        console.log(`Enhanced movie data for ${enhancedMovie.title}:`, {
          id: enhancedMovie.id,
          title: enhancedMovie.title,
          year: enhancedMovie.year,
          rating: enhancedMovie.user_rating,
          genres: enhancedMovie.genre_names?.length || 0,
          hasPoster: !!enhancedMovie.poster
        });
        
        // Ensure we have essential movie properties
        if (!enhancedMovie.title) {
          console.warn(`Movie ${movie.id} missing title after enhancement, skipping`);
          continue;
        }
        
        try {
          const sourcesData = await apiCall(
            `${BASE_URL}/title/${movie.id}/sources/?apiKey=${API_KEY}`
          );
          enhancedMovie.streaming_sources = sourcesData || [];
          console.log(`Got ${enhancedMovie.streaming_sources.length} streaming sources for ${enhancedMovie.title}`);
        } catch (error) {
          console.log(`Failed to get streaming sources for ${enhancedMovie.title}:`, error.message);
        }
        
        detailedMovies.push(enhancedMovie);
        
      } catch (error) {
        console.error(`Error processing movie ${movie.id} (${movieName}):`, error);
        failedRequests.push({ id: movie.id, name: movieName, error: error.message });
        
        // Still try to create a basic movie object
        const basicMovie = {
          id: movie.id,
          title: movieName,
          year: movie.year || 'Unknown',
          poster: movie.image_url || '/placeholder-image.jpg',
          user_rating: null,
          genre_names: [],
          plot_overview: 'Error loading details',
          runtime_minutes: null,
          streaming_sources: []
        };
        
        detailedMovies.push(basicMovie);
        continue;
      }
    }
    
    console.log('=== PROCESSING SUMMARY ===');
    console.log('Successfully processed:', detailedMovies.length, 'movies');
    console.log('Failed requests:', failedRequests.length);
    
    return detailedMovies.filter(movie => movie && movie.title);
  } catch (error) {
    console.error('Enhanced search error:', error);
    console.error('Error stack:', error.stack);
    showNotification(`Search error: ${error.message}`, 'warning');
    return [];
  }
}

// Display movies in grid format
function displayMoviesGrid(movies) {
  console.log('=== DISPLAYING MOVIES GRID ===');
  console.log('Input movies count:', movies?.length || 0);
  
  if (!movies || movies.length === 0) {
    console.log('No movies to display');
    moviesGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 40px;">
        <h3 style="color: #00e0ff;">No movies found</h3>
        <p style="color: #888;">Try different search terms</p>
      </div>
    `;
    moviesGrid.style.display = 'grid';
    return;
  }
  
  try {
    console.log('Processing movies for grid display...');
    
    const movieCards = movies.map((movie, index) => {
      if (!movie) {
        console.warn(`Movie at index ${index} is null/undefined`);
        return '';
      }
      
      if (!movie.title) {
        console.warn(`Movie at index ${index} missing title:`, movie);
        return '';
      }
      
      // Sanitize and prepare movie data
      const safeMovie = {
        id: movie.id || `unknown-${index}`,
        title: (movie.title || 'Unknown Title').replace(/'/g, "&#39;").replace(/"/g, "&quot;"),
        poster: movie.poster || movie.posterMedium || '/placeholder-image.jpg',
        user_rating: movie.user_rating || null,
        year: movie.year || 'Unknown',
        genre_names: movie.genre_names || []
      };
      
      console.log(`Creating card for: ${safeMovie.title} (${safeMovie.year})`);
      
      return `
        <div class="movie-card" 
             onclick="openMovieModal(${safeMovie.id})" 
             data-movie-id="${safeMovie.id}"
             title="Click to view details for ${safeMovie.title}">
          <div class="movie-poster-container">
            <img src="${safeMovie.poster}" 
                 alt="${safeMovie.title} poster" 
                 onerror="this.src='/placeholder-image.jpg'; this.onerror=null;" 
                 loading="lazy" />
            ${safeMovie.user_rating ? `
              <div class="rating-overlay">
                <span class="rating-badge">⭐ ${safeMovie.user_rating}</span>
              </div>
            ` : ''}
          </div>
          <div class="movie-info">
            <h3 class="movie-title">${safeMovie.title}</h3>
            <div class="movie-meta">
              <div class="year">${safeMovie.year}</div>
              ${safeMovie.genre_names.length > 0 ? `
                <div class="genres">${safeMovie.genre_names.slice(0, 2).join(', ')}</div>
              ` : '<div class="genres">Unknown Genre</div>'}
            </div>
          </div>
        </div>
      `;
    }).filter(card => card !== '');
    
    console.log(`Generated ${movieCards.length} movie cards from ${movies.length} movies`);
    
    if (movieCards.length === 0) {
      console.warn('No valid movie cards generated');
      moviesGrid.innerHTML = `
        <div class="error-state" style="grid-column: 1 / -1; text-align: center; padding: 40px;">
          <h3 style="color: #ff6b6b;">Unable to Display Movies</h3>
          <p style="color: #888;">Movie data is incomplete or corrupted</p>
          <button onclick="performSearch()" style="margin-top: 20px; padding: 10px 20px; background: #00e0ff; color: black; border: none; border-radius: 5px; cursor: pointer;">
            Try Again
          </button>
        </div>
      `;
      moviesGrid.style.display = 'grid';
      return;
    }
    
    // Inject the HTML
    moviesGrid.innerHTML = movieCards.join('');
    moviesGrid.style.display = 'grid';
    
    showNotification(`Displaying ${movieCards.length} movies`, 'success');
    
  } catch (error) {
    console.error('Error displaying movies grid:', error);
    console.error('Error stack:', error.stack);
    moviesGrid.innerHTML = `
      <div class="error-state" style="grid-column: 1 / -1; text-align: center; padding: 40px;">
        <h3 style="color: #ff6b6b;">Error Displaying Results</h3>
        <p style="color: #888;">There was an error rendering the movie grid</p>
        <p style="color: #666; font-size: 0.9rem;">Error: ${error.message}</p>
        <button onclick="performSearch()" style="margin-top: 20px; padding: 10px 20px; background: #00e0ff; color: black; border: none; border-radius: 5px; cursor: pointer;">
          Try Again
        </button>
      </div>
    `;
    moviesGrid.style.display = 'grid';
  }
  
  console.log('=== MOVIES GRID DISPLAY COMPLETE ===');
}

// Open movie modal with full details
async function openMovieModal(movieId) {
  showLoading();
  
  try {
    // Fetch movie details and streaming sources
    const movie = await apiCall(`${BASE_URL}/title/${movieId}/details/?apiKey=${API_KEY}`);
    const sources = await apiCall(`${BASE_URL}/title/${movieId}/sources/?apiKey=${API_KEY}`).catch(() => []);
    
    // Get streaming availability
    const streamingInfo = formatStreamingInfo(sources);
    
    const modalContent = `
      <div class="advanced-modal-content">
        <!-- Header Section -->
        <div class="modal-header">
          <div class="movie-poster-section">
            <img src="${movie.poster || movie.posterMedium || '/placeholder-image.jpg'}" 
                 alt="${movie.title}" class="modal-poster" />
          </div>
          
          <div class="movie-info-section">
            <h2 class="modal-title">${movie.title}</h2>
            <div class="movie-meta">
              <span class="meta-item">📅 ${movie.year || 'Unknown'}</span>
              <span class="meta-item">⏱️ ${movie.runtime_minutes ? `${movie.runtime_minutes} min` : 'Unknown'}</span>
              <span class="meta-item">⭐ ${movie.user_rating || 'N/A'}/10</span>
            </div>
            
            <div class="genres-section">
              ${movie.genre_names?.map(genre => `<span class="genre-tag">${genre}</span>`).join('') || '<span class="genre-tag">Unknown</span>'}
            </div>
            
            ${streamingInfo ? `
              <div class="streaming-section">
                <h4>🎬 Available On:</h4>
                <div class="streaming-platforms">${streamingInfo}</div>
              </div>
            ` : ''}
          </div>
        </div>
        
        <!-- Plot Section -->
        <div class="plot-section">
          <h3>📖 Plot Summary</h3>
          <p class="plot-text">${movie.plot_overview || 'No plot summary available.'}</p>
        </div>
      </div>
    `;
    
    modalBody.innerHTML = modalContent;
    movieModal.style.display = 'flex';
    movieModal.offsetHeight;
    movieModal.classList.add('show');
    
  } catch (error) {
    console.error('Error loading movie details:', error);
    showNotification('Failed to load movie details: ' + error.message, 'error');
  } finally {
    hideLoading();
  }
}

// Format streaming information
function formatStreamingInfo(sources) {
  if (!sources || sources.length === 0) {
    return '<span class="streaming-unavailable">🔍 Streaming info not available</span>';
  }
  
  const uniqueSources = [...new Set(sources.map(source => source.name))];
  return uniqueSources.slice(0, 5).map(source => 
    `<span class="streaming-badge">${source}</span>`
  ).join(' ');
}

// Close modal
function closeModal() {
  movieModal.classList.remove('show');
  setTimeout(() => {
    movieModal.style.display = 'none';
  }, 300);
}

// Show popular movies
async function showPopularMovies() {
  showLoading();
  try {
    const data = await apiCall(`${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie&limit=20`);
    
    if (data.titles && data.titles.length > 0) {
      const detailedMovies = [];
      for (let i = 0; i < Math.min(data.titles.length, 12); i++) {
        try {
          const details = await apiCall(`${BASE_URL}/title/${data.titles[i].id}/details/?apiKey=${API_KEY}`);
          detailedMovies.push(details);
        } catch (error) {
          console.log('Error fetching details for movie:', data.titles[i].id);
        }
      }
      
      currentMovies = detailedMovies;
      displayMoviesGrid(detailedMovies);
      showNotification(`Showing ${detailedMovies.length} popular movies`, 'success');
      searchBar.value = 'Popular Movies';
    } else {
      showNotification('No popular movies found', 'warning');
    }
  } catch (error) {
    console.error('Error fetching popular movies:', error);
    showNotification('Failed to load popular movies', 'warning');
  }
  hideLoading();
}

// Page initialization
window.addEventListener("pageshow", () => {
  initializePage();
});